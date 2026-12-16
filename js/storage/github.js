// The only file that knows about GitHub. Swap this to change where moments live.
// A backend offers: check(), list(), read(file), current(path), write(path, text, sha), remove(path, sha).

const API = 'https://api.github.com';

export class StorageError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code; // offline | auth | missing | forbidden | conflict | rate | public | other
  }
}

export function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function fromBase64(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function createGitHubBackend({ owner, repo, token, fetchImpl }) {
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  const base = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  async function call(url, { method = 'GET', body } = {}) {
    let res;
    try {
      res = await doFetch(url, {
        method,
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new StorageError('offline', 'No connection to GitHub.');
    }
    if (res.ok) return res.status === 204 ? null : res.json();

    const detail = await res.json().then((j) => j.message || '', () => '');
    if (res.status === 401) throw new StorageError('auth', 'GitHub rejected the key. It may have expired.');
    if (res.status === 429 || (res.status === 403 && /rate limit/i.test(detail))) {
      throw new StorageError('rate', 'GitHub is rate limiting. It will retry later.');
    }
    if (res.status === 403) throw new StorageError('forbidden', 'The key cannot write here. Give it Contents: read and write.');
    if (res.status === 404) throw new StorageError('missing', 'GitHub cannot find that repo with this key.');
    if (res.status === 409 || res.status === 422) throw new StorageError('conflict', detail || 'The file changed on GitHub.');
    throw new StorageError('other', `GitHub error ${res.status}. ${detail}`.trim());
  }

  const contentsUrl = (path) => `${base}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;

  return {
    async check() {
      const data = await call(base);
      if (!data.private) {
        throw new StorageError('public', 'That repo is public. Your moments need a private one.');
      }
    },

    async list() {
      let tree;
      try {
        tree = await call(`${base}/git/trees/HEAD?recursive=1`);
      } catch (err) {
        // A brand-new repo with no commits has no tree yet. Anything else is a real error.
        if (err.code === 'conflict') return [];
        throw err;
      }
      if (tree.truncated) throw new StorageError('other', 'GitHub cut the file list short. Not everything could be listed.');
      return tree.tree
        .filter((e) => e.type === 'blob' && e.path.startsWith('moments/') && e.path.endsWith('.md'))
        .map((e) => ({ path: e.path, sha: e.sha }));
    },

    async read({ sha }) {
      const blob = await call(`${base}/git/blobs/${sha}`);
      return fromBase64(blob.content);
    },

    async current(path) {
      try {
        const file = await call(contentsUrl(path));
        return { sha: file.sha, text: fromBase64(file.content) };
      } catch (err) {
        if (err.code === 'missing') return null;
        throw err;
      }
    },

    async write(path, text, sha) {
      const res = await call(contentsUrl(path), {
        method: 'PUT',
        body: {
          message: `${sha ? 'Update' : 'Add'} ${path.split('/').pop()}`,
          content: toBase64(text),
          ...(sha ? { sha } : {}),
        },
      });
      return { sha: res.content.sha };
    },

    async remove(path, sha) {
      await call(contentsUrl(path), {
        method: 'DELETE',
        body: { message: `Delete ${path.split('/').pop()}`, sha },
      });
    },
  };
}
