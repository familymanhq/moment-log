import { benefits, inspiration } from '../about.js';
import { localDate } from '../format.js';
import { allAsJson, allAsMarkdown } from '../export.js';
import { h, loadNames, saveNames, syncButton, toast } from '../ui.js';

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// What happens to a moment, one topic each. The first line under a title is the short answer.
const STORAGE_FACTS = [
  ['Where it is kept', 'On this device and in your private GitHub repo.', [
    'No other server gets them.',
    'The app does not encrypt them.',
  ]],
  ['Saving', 'Saves here, then sends to GitHub on its own.', []],
  ['Editing', 'Saves here right away. GitHub follows in seconds.', [
    'Sync your other devices to get the change.',
    'Changed in two places? You keep both.',
    'GitHub keeps old versions.',
  ]],
  ['Deleting', 'Removes it from this device and GitHub.', [
    'Other devices keep their copy. Delete it there too.',
    'Editing that copy sends it back to GitHub.',
    'If another device changed it first, it stays.',
    'GitHub keeps old versions.',
  ]],
  ['No internet', 'Keep capturing. It sends when you are back online.', [
    'Unsent moments show "Waiting to sync".',
    'Open the app to send them.',
    'Clearing browser data first loses them.',
  ]],
  ['Another device', 'Tap Sync with GitHub to bring moments in.', [
    'Set up the same repo there first.',
    'Sync adds and updates. It never removes.',
    'Names and drafts stay on each device.',
  ]],
];

// One toggle for all of it, so it reads straight through once open.
const storageFacts = (repo) => h('details', { class: 'facts' },
  h('summary', {}, h('span', {}, h('b', {}, 'Your moments are private'), h('span', {}, 'For more details, look below.'))),
  STORAGE_FACTS.map(([title, short, lines]) => h('section', {},
    h('h3', {}, title),
    h('p', {}, short),
    lines.length > 0 && h('ul', {}, lines.map((line) => h('li', {}, line))))),
  h('p', { class: 'field-note' }, `Your repo: ${repo}`));

export function settingsView(root, { store, config, namespace, saveConfig }) {
  const status = h('p', { class: 'field-note', role: 'status' });
  const drawStatus = () => {
    const waiting = store.pendingCount();
    const { state, message } = store.status;
    status.textContent = state === 'syncing' ? 'Sending'
      : state === 'error' || state === 'offline' ? `${message} ${waiting ? `${waiting} waiting on this device.` : ''}`
      : waiting ? `${waiting} waiting on this device.` : 'Everything is sent.';
    status.className = `field-note${state === 'error' ? ' error' : ''}`;
  };

  function disconnect() {
    const waiting = store.pendingCount();
    const warning = waiting
      ? `${waiting === 1 ? '1 moment is' : `${waiting} moments are`} not on GitHub yet. Reconnect this repo to send. Disconnect?`
      : 'Disconnect? This removes your key and moments from this device. GitHub keeps your moments.';
    if (!confirm(warning)) return;
    if (!waiting) {
      localStorage.removeItem(`ml.${namespace}.moments`);
      localStorage.removeItem(`ml.${namespace}.draft`);
    }
    saveConfig(null);
  }

  // Two steps, like deleting a repo on GitHub: read the warning, then type the words.
  function eraseDialog() {
    const repo = `${config.owner}/${config.repo}`;
    const note = h('p', { class: 'field-note error', role: 'alert' });
    const go = h('button', { type: 'submit', class: 'danger-button wide', disabled: true }, 'Delete everything');
    const input = h('input', {
      id: 'confirm-delete', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      oninput: () => { go.disabled = input.value.trim().toLowerCase() !== 'delete everything'; },
    });
    const cancel = h('button', { type: 'button', class: 'secondary wide', onclick: () => { dialog.close(); dialog.remove(); } }, 'Cancel');

    async function submit(e) {
      e.preventDefault();
      if (go.disabled) return;
      go.disabled = cancel.disabled = true;
      go.textContent = 'Deleting';
      const result = await store.eraseAll();
      if (!result.ok) {
        note.textContent = `${result.message} ${result.deleted} deleted from GitHub. Nothing was removed from this device. Try again.`;
        go.textContent = 'Delete everything';
        go.disabled = cancel.disabled = false;
        return;
      }
      const mine = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
        .filter((k) => k.startsWith(`ml.${namespace}.`));
      mine.forEach((k) => localStorage.removeItem(k));
      saveConfig(null);
    }

    const dialog = h('dialog', { class: 'erase', 'aria-labelledby': 'erase-h', oncancel: () => dialog.remove() },
      h('form', { class: 'stack', onsubmit: submit, novalidate: true },
        h('h2', { id: 'erase-h' }, 'Are you sure?'),
        h('p', {}, 'This deletes every moment in ', h('b', {}, repo), ' and on this device. You cannot undo this.'),
        h('ul', {},
          h('li', {}, 'Other devices keep their copies.'),
          h('li', {}, 'GitHub keeps old versions. Delete the repo to erase them.')),
        h('button', { type: 'button', class: 'link', onclick: () => download(`moments-${localDate()}.md`, 'text/markdown', allAsMarkdown(store.all())) }, 'Download a copy first'),
        h('label', { class: 'field-label', for: 'confirm-delete' }, 'Type delete everything to confirm'), input,
        note, go, cancel));
    root.append(dialog);
    dialog.showModal();
  }

  const section = (title, ...children) => h('section', { class: 'setting' }, h('h2', {}, title), children);

  root.append(...[
    h('h1', {}, 'Profile'),

    h('section', { class: 'sync', 'aria-label': 'Sync' },
      h('div', { class: 'actions' },
        syncButton(store),
        h('a', { class: 'secondary', href: '#/setup' }, 'Change key or repo'),
        h('button', { type: 'button', class: 'link danger', onclick: disconnect }, 'Disconnect'))),

    h('div', { class: 'privacy' },
      storageFacts(`${config.owner}/${config.repo}`),
      status),

    section('Remember your moments', benefits(), inspiration()),

    section('Names',
      h('p', { id: 'names-hint' }, 'People to track in Patterns. Separate with commas.'),
      h('label', { class: 'sr-only', for: 'names' }, 'Names'),
      h('input', {
        id: 'names', class: 'text', type: 'text', autocomplete: 'off', autocapitalize: 'words',
        'aria-describedby': 'names-hint', value: loadNames(namespace).join(', '), placeholder: 'Maya, Theo',
        onchange: (e) => { e.target.value = saveNames(namespace, e.target.value).join(', '); toast('Names saved'); },
      })),

    section('Your data',
      h('p', {}, 'Download everything on this device.'),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'secondary', onclick: () => download(`moments-${localDate()}.md`, 'text/markdown', allAsMarkdown(store.all())) }, 'Markdown'),
        h('button', { type: 'button', class: 'secondary', onclick: () => download(`moments-${localDate()}.json`, 'application/json', allAsJson(store.all())) }, 'JSON')),
      h('p', {}, 'Delete all moments from GitHub and this device.'),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'link danger', onclick: eraseDialog }, 'Delete everything'))),

    section('Licenses',
      h('p', {}, 'App code: MIT. Fonts: SIL Open Font License.'),
      h('ul', { class: 'licenses' }, [['App code', 'LICENSE'], ['Literata', 'fonts/LICENSE-literata.txt'], ['Source Sans 3', 'fonts/LICENSE-source-sans-3.txt']].map(([name, file]) =>
        h('li', {}, h('a', { class: 'link', href: file, target: '_blank', rel: 'noopener' }, `${name} license`))))),

  ]);

  drawStatus();
  return store.subscribe(drawStatus);
}
