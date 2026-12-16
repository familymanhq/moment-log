// Moments are written to this device first, then pushed to the backend.
// Saving only sends. Bringing moments in happens when asked (sync({ pull: true })),
// and it adds or updates. It never removes a moment from this device.
// Nothing here knows which backend it is talking to.

import { parse, serialize, pathFor, idFromPath, newMoment, makeId } from './format.js';

const SETTLE_MS = 60_000; // GitHub's file list can lag a write; don't trust it for this long.

export function createStore({ kv, backend, namespace, now = () => Date.now() }) {
  const KEY = `ml.${namespace}.moments`;
  const listeners = new Set();
  let status = { state: 'idle', message: '' };
  let running = null;
  let again = false;
  let memoRaw = null;
  let memo = {};

  function load() {
    const raw = kv.getItem(KEY);
    if (raw !== memoRaw) {
      memoRaw = raw;
      try { memo = raw ? JSON.parse(raw) : {}; }
      catch {
        // Keep the unreadable copy rather than overwriting it.
        kv.setItem(`${KEY}.corrupt.${now()}`, raw);
        memo = {};
      }
    }
    return memo;
  }

  // Always re-read before changing, so a second tab cannot be clobbered.
  function mutate(fn) {
    const records = structuredClone(load());
    fn(records);
    const raw = JSON.stringify(records);
    kv.setItem(KEY, raw); // throws when storage is full; callers surface it
    memoRaw = raw;
    memo = records;
  }

  const emit = (detail = {}) => listeners.forEach((fn) => fn(detail));
  const setStatus = (state, message = '') => { status = { state, message }; emit({ status: true }); };

  const view = (rec) => ({ ...parse(rec.text, rec.id), pending: !!rec.pending });

  function all() {
    return Object.values(load())
      .filter((r) => !r.deleted)
      .map(view)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }

  function get(id) {
    const rec = load()[id];
    return rec && !rec.deleted ? view(rec) : null;
  }

  function add({ story, date, memory }) {
    const moment = newMoment({ story, date, memory, now: new Date(now()) });
    mutate((r) => {
      r[moment.id] = { id: moment.id, text: serialize(moment), sha: null, pending: true };
    });
    emit({ id: moment.id });
    return moment;
  }

  function update(id, patch) {
    let changed = false;
    mutate((records) => {
      const rec = records[id];
      if (!rec || rec.deleted) return;
      const next = { ...parse(rec.text, id), ...patch };
      const text = serialize(next);
      if (text !== rec.text) {
        rec.text = text;
        rec.pending = true;
        changed = true;
      }
    });
    if (changed) emit({ id });
    return get(id);
  }

  function remove(id) {
    mutate((records) => {
      const rec = records[id];
      if (!rec) return;
      if (!rec.sha && !sentBy(rec).length) delete records[id];
      else Object.assign(rec, { deleted: true, pending: true });
    });
    emit({ id });
  }

  // Everything this device has tried to send for a moment. A reply can get lost after GitHub saved it.
  const sentBy = (rec) => rec.sent || (rec.lastSent ? [rec.lastSent] : []);

  // True only when GitHub holds a version this device has seen, so replacing it loses nothing.
  const seen = (rec, remote) => remote.sha === rec.sha || sentBy(rec).includes(remote.text);

  const pendingCount = () => Object.values(load()).filter((r) => r.pending).length;

  async function pushDelete(rec) {
    const path = pathFor(rec.id);
    const remote = await backend.current(path);
    // Changed somewhere else since this device saw it: keep it rather than delete words nobody here read.
    if (remote && !seen(rec, remote) && remote.text !== rec.text) {
      mutate((r) => { r[rec.id] = { id: rec.id, text: remote.text, sha: remote.sha, pending: false }; });
      emit({ kept: rec.id });
      return;
    }
    if (remote) await backend.remove(path, remote.sha);
    mutate((r) => { delete r[rec.id]; });
  }

  async function pushOne(rec) {
    if (rec.deleted) return pushDelete(rec);
    const path = pathFor(rec.id);
    const text = rec.text;
    mutate((r) => {
      const cur = r[rec.id];
      if (cur) cur.sent = [...sentBy(cur).filter((t) => t !== text), text].slice(-10);
    });

    let sha;
    try {
      ({ sha } = await backend.write(path, text, rec.sha));
    } catch (err) {
      if (err.code !== 'conflict') throw err;
      const remote = await backend.current(path);
      if (!remote) ({ sha } = await backend.write(path, text, null));
      else if (remote.text === text) sha = remote.sha; // earlier attempt landed
      // Safe to overwrite: our own earlier send, or the file is unchanged and GitHub was just busy.
      else if (seen(rec, remote)) {
        ({ sha } = await backend.write(path, text, remote.sha));
      }
      else return keepBoth(rec.id, remote);
    }

    mutate((r) => {
      const cur = r[rec.id];
      if (!cur) return;
      cur.sha = sha;
      cur.syncedAt = now();
      cur.pending = cur.deleted || cur.text !== text; // edited while we were sending
      if (cur.pending) again = true;
    });
    emit({ id: rec.id, synced: true });
  }

  // Edited in two places: GitHub's version stays put, ours becomes a second moment.
  function keepBoth(id, remote) {
    mutate((r) => {
      const mine = r[id];
      const copyId = makeId(new Date(now()));
      r[copyId] = { id: copyId, text: mine.text, sha: null, pending: true };
      r[id] = { id, text: remote.text, sha: remote.sha, pending: false };
    });
    again = true;
    emit({ conflict: id });
  }

  async function pull() {
    const result = { added: 0, updated: 0 };
    const wanted = [];
    for (const file of await backend.list()) {
      const id = idFromPath(file.path);
      if (!id) continue;
      const rec = load()[id];
      const settling = rec?.syncedAt && now() - rec.syncedAt < SETTLE_MS;
      if (!rec || (!rec.pending && !settling && rec.sha !== file.sha)) wanted.push({ ...file, id });
    }

    for (let i = 0; i < wanted.length; i += 8) {
      const batch = wanted.slice(i, i + 8);
      const texts = await Promise.all(batch.map((f) => backend.read(f)));
      mutate((r) => {
        batch.forEach((f, n) => {
          if (r[f.id]?.pending) return; // changed here while we were reading
          // Words on this device are never replaced by an empty file.
          if (r[f.id] && !parse(texts[n], f.id).story && parse(r[f.id].text, f.id).story) return;
          if (!r[f.id]) result.added++;
          else if (r[f.id].text !== texts[n]) result.updated++;
          r[f.id] = { id: f.id, text: texts[n], sha: f.sha, pending: false };
        });
      });
    }
    if (result.added || result.updated) emit({ pulled: true });
    return result;
  }

  async function runSync(wantPull) {
    setStatus('syncing');
    try {
      let rounds = 0;
      let stuck = null;
      do {
        again = false;
        for (const rec of Object.values(load()).filter((r) => r.pending)) {
          const fresh = load()[rec.id];
          if (!fresh?.pending) continue;
          try { await pushOne(fresh); }
          catch (err) {
            if (!['conflict', 'other'].includes(err.code)) throw err;
            stuck = err; // one bad file must not hold back the rest
          }
        }
      } while (again && ++rounds < 5);
      const pulled = wantPull ? await pull() : null;
      if (stuck) throw stuck;
      setStatus('idle');
      return pulled;
    } catch (err) {
      setStatus(err.code === 'offline' ? 'offline' : 'error', err.message);
    }
  }

  // With pull, resolves to { added, updated } when it worked.
  function sync({ pull: wantPull = false } = {}) {
    if (running) {
      again = true;
      return running.then(() => (wantPull || (pendingCount() && status.state === 'idle') ? sync({ pull: wantPull }) : undefined));
    }
    running = runSync(wantPull).finally(() => { running = null; });
    return running;
  }

  // Removes every moment from GitHub and then from this device. Nothing here is touched until
  // GitHub has confirmed every file is gone, so a failure can simply be tried again.
  async function runErase() {
    let deleted = 0;
    try {
      for (const file of await backend.list()) {
        try { await backend.remove(file.path, file.sha); }
        catch (err) {
          if (err.code !== 'conflict') throw err;
          const fresh = await backend.current(file.path);
          if (fresh) await backend.remove(file.path, fresh.sha);
        }
        deleted++;
      }
      mutate((r) => { for (const id of Object.keys(r)) delete r[id]; });
      setStatus('idle');
      return { ok: true, deleted };
    } catch (err) {
      return { ok: false, deleted, message: err.message };
    }
  }

  // Takes the same turn as a send, so nothing gets re-sent halfway through.
  function eraseAll() {
    if (running) return running.then(eraseAll);
    const erasing = runErase();
    running = erasing.then(() => {}).finally(() => { running = null; });
    return erasing;
  }

  return {
    all, get, add, update, remove, sync, eraseAll, pendingCount,
    get status() { return status; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
