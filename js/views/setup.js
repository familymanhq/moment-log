import { createGitHubBackend } from '../storage/github.js';
import { h } from '../ui.js';

export function parseRepo(input) {
  const cleaned = input.trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');
  const m = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/.exec(cleaned);
  return m ? { owner: m[1], repo: m[2] } : null;
}

export function setupView(root, { config, saveConfig }) {
  const repo = h('input', {
    id: 'repo', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    placeholder: 'your-name/moment-log-data',
    value: config?.mode === 'github' ? `${config.owner}/${config.repo}` : '',
  });
  const token = h('input', {
    id: 'token', type: 'password', autocomplete: 'off', placeholder: 'github_pat_...',
  });
  const error = h('p', { class: 'field-note error', role: 'alert' });
  const connect = h('button', { type: 'submit', class: 'primary wide' }, 'Connect');

  async function submit(e) {
    e.preventDefault();
    error.textContent = '';
    const target = parseRepo(repo.value);
    if (!target) { error.textContent = 'Write the repo as owner/name.'; repo.focus(); return; }
    const key = token.value.trim();
    if (!key) { error.textContent = 'Paste the key.'; token.focus(); return; }
    connect.disabled = true;
    connect.textContent = 'Checking';
    try {
      await createGitHubBackend({ ...target, token: key }).check();
      saveConfig({ mode: 'github', ...target, token: key });
    } catch (err) {
      error.textContent = err.code === 'offline' ? 'No connection. Setup needs to be online once.' : err.message;
      connect.disabled = false;
      connect.textContent = 'Connect';
    }
  }

  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

  root.append(...[
    h('header', { class: 'page-head' },
      h('h1', {}, config ? 'Change connection' : 'Moment Log'),
      h('p', {}, 'Say what happened. It saves on this device and sends a copy to your own private GitHub repo.'),
      h('p', {}, 'Sending goes one way. Moments from GitHub or your other devices do not show here.'),
      h('p', {}, 'You set this up once on each device.')),
    h('ol', { class: 'steps' },
      h('li', {}, link('https://github.com/new', 'Make a private repo'), ' for your moments. Skip this if you already have it.'),
      h('li', {}, link('https://github.com/settings/personal-access-tokens/new', 'Make a fine-grained key'),
        '. Limit it to that one repo. Under permissions, set Contents to read and write.'),
      h('li', {}, 'Paste both below.')),
    h('form', { class: 'stack', onsubmit: submit, novalidate: true },
      h('label', { class: 'field-label', for: 'repo' }, 'Private repo'), repo,
      h('label', { class: 'field-label', for: 'token' }, 'Key'), token,
      h('p', { class: 'field-note' }, 'The key is stored on this device only.'),
      error, connect),
    config && h('div', { class: 'alt' }, h('a', { href: '#/settings' }, 'Cancel')),
  ].filter(Boolean));
}
