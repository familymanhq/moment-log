// One saved moment: read it, fix it, shape it into a story, share it.

import { NOTE_FIELDS } from '../format.js';
import { groupByKey, groupOfWord } from '../feelings.js';
import { related } from '../insights.js';
import { h, autoGrow, dateField, dateLabel, icon, momentRow, toast } from '../ui.js';
import { momentFields } from './editor.js';

const backLink = (href, label) => h('a', { class: 'link', href }, icon('back'), label);

function asText(m) {
  const parts = [`${m.date}`, m.story];
  if (m.remindsOf) parts.push(`Reminds me of: ${m.remindsOf}`);
  for (const f of NOTE_FIELDS) if (m.notes[f.key]) parts.push(`${f.label}: ${m.notes[f.key]}`);
  return parts.join('\n\n');
}

// The phone's own share sheet, so a moment can go straight to a person.
// Shares the story only. Story notes are for you.
function share(m) {
  const text = m.story;
  if (navigator.share) {
    navigator.share({ text }).catch((e) => { if (e.name !== 'AbortError') copy(text); });
  } else {
    copy(text);
  }
}

function copy(text) {
  navigator.clipboard.writeText(text).then(() => toast('Copied. Paste it anywhere.'), () => toast('Could not copy'));
}

function readMode(root, ctx, id) {
  const { store } = ctx;
  const body = h('div', { class: 'moment' });

  function draw() {
    const m = store.get(id);
    if (!m) { body.replaceChildren(h('p', { class: 'empty' }, 'This moment is gone.'), backLink('#/past', 'All moments')); return; }

    const feelings = m.feelings.length
      ? m.feelings.map((w) => h('span', { class: `chip ${groupOfWord(w)?.key || ''}` }, h('i', { class: 'dot' }), w))
      : m.feelingGroups.map((k) => h('span', { class: `chip ${k}` }, h('i', { class: 'dot' }), groupByKey(k)?.label || k));
    const notes = NOTE_FIELDS.filter((f) => m.notes[f.key]);
    const near = related(m, store.all());

    body.replaceChildren(...[
      h('div', { class: 'moment-top' },
        backLink('#/past', 'All moments'),
        h('a', { class: 'link', href: `#/m/${id}/edit` }, 'Edit')),
      h('header', {},
        h('h1', {}, dateLabel(m.date)),
        m.pending && h('p', { class: 'tag warn' }, 'Waiting to sync')),
      h('p', { class: 'prose' }, m.story),
      feelings.length > 0 && h('div', { class: 'chips', role: 'group', 'aria-label': 'Feelings' }, feelings),
      m.remindsOf && h('section', {}, h('h2', {}, 'Reminds me of'), h('p', { class: 'prose small' }, m.remindsOf)),
      notes.length > 0 && h('section', {},
        h('h2', {}, 'Story notes'),
        h('dl', { class: 'notes' }, notes.map((f) => [h('dt', {}, f.label), h('dd', {}, m.notes[f.key])]))),
      h('div', { class: 'actions' },
        h('a', { class: 'secondary', href: `#/m/${id}/story` }, notes.length ? 'Keep shaping' : 'Shape into a story'),
        h('button', { type: 'button', class: 'secondary', onclick: () => share(m) }, 'Share')),
      near.length > 0 && h('section', {},
        h('h2', {}, 'Might connect'),
        h('ul', { class: 'rows' }, near.map((r) => {
          const row = momentRow(r.moment);
          row.querySelector('.row-meta').append(h('span', { class: 'why' }, `shares ${r.why.join(', ')}`));
          return row;
        }))),
      h('div', { class: 'quiet-actions' },
        h('button', {
          type: 'button', class: 'link subtle',
          onclick: () => navigator.clipboard.writeText(asText(m)).then(() => toast('Copied'), () => toast('Could not copy')),
        }, 'Copy text'),
        h('button', {
          type: 'button', class: 'link subtle danger',
          onclick: () => {
            if (!confirm('Delete this moment? Its file is removed from GitHub. Copies on your other devices stay until you delete them there. Older versions stay in the repo history.')) return;
            store.remove(id);
            store.sync();
            location.hash = '#/past';
          },
        }, 'Delete')),
    ].filter(Boolean));
  }

  root.append(body);
  draw();
  return store.subscribe((e) => { if (!e.status) draw(); });
}

function editMode(root, { store }, id) {
  const moment = store.get(id);
  const fields = momentFields(store, moment);
  const date = dateField(moment.date, (iso) => fields.change({ date: iso }));
  root.append(
    h('div', { class: 'moment-top' }, backLink(`#/m/${id}`, 'Back'), date),
    h('h1', { class: 'sr-only' }, 'Edit moment'),
    h('div', { class: 'reflect' }, fields.nodes),
    h('div', { class: 'save-bar' }, fields.state, h('a', { class: 'primary', href: `#/m/${id}` }, 'Done')),
  );
  return () => fields.close();
}

function storyMode(root, { store }, id) {
  const moment = store.get(id);
  const notes = { ...moment.notes };
  let timer;
  let dirty = false;
  const state = h('span', { class: 'save-state', role: 'status' }, '');
  const flush = () => {
    clearTimeout(timer);
    if (dirty) { dirty = false; store.sync(); }
  };

  const fields = NOTE_FIELDS.map((f) => {
    const area = autoGrow(h('textarea', {
      id: `note-${f.key}`, class: 'story-input compact short', rows: '2', value: notes[f.key] || '',
      'aria-describedby': `hint-${f.key}`,
      oninput: () => {
        notes[f.key] = area.value;
        try { store.update(id, { notes: { ...notes } }); }
        catch { state.textContent = 'Not kept. This device is out of storage.'; return; }
        state.textContent = 'Kept on this device';
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(flush, 4000);
      },
    }));
    return h('section', {},
      h('label', { class: 'question', for: `note-${f.key}` }, f.label),
      h('p', { class: 'field-note', id: `hint-${f.key}` }, f.hint),
      area);
  });

  root.append(
    h('div', { class: 'moment-top' }, backLink(`#/m/${id}`, 'Back')),
    h('header', { class: 'page-head' },
      h('h1', {}, 'Shape into a story'),
      h('p', {}, 'A story is one moment of change. Write down the beats. Tell it fresh each time.')),
    h('blockquote', { class: 'prose small quote' }, moment.story),
    h('div', { class: 'reflect' }, fields),
    h('details', { class: 'tips' },
      h('summary', {}, 'While telling it'),
      h('dl', {},
        h('dt', {}, 'Detail'), h('dd', {}, 'describe only what the story needs. Keep the names.'),
        h('dt', {}, 'Suspense'), h('dd', {}, 'say that something happened before you say what it was'),
        h('dt', {}, 'Delivery'), h('dd', {}, 'memorize your two or three best lines and let the rest move'))),
    h('div', { class: 'save-bar' }, state, h('a', { class: 'primary', href: `#/m/${id}` }, 'Done')),
  );
  const unsubscribe = store.subscribe(() => {
    if (state.textContent && store.get(id)?.pending === false) state.textContent = 'Saved';
  });
  return () => { flush(); unsubscribe(); };
}

export function momentView(root, ctx, id, mode) {
  if (!ctx.store.get(id)) { location.replace('#/past'); return; }
  if (mode === 'edit') return editMode(root, ctx, id);
  if (mode === 'story') return storyMode(root, ctx, id);
  return readMode(root, ctx, id);
}
