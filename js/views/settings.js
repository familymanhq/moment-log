import { localDate } from '../format.js';
import { allAsJson, allAsMarkdown, reminderIcs } from '../export.js';
import { h, loadNames, saveNames, syncButton, toast } from '../ui.js';

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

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
      ? `${waiting === 1 ? '1 moment has' : `${waiting} moments have`} not reached GitHub yet. They stay on this device. They send if you reconnect the same repo. Disconnect anyway?`
      : 'Remove the key and your moments from this device? GitHub keeps them. Reconnect and sync to bring them back.';
    if (!confirm(warning)) return;
    if (!waiting) {
      localStorage.removeItem(`ml.${namespace}.moments`);
      localStorage.removeItem(`ml.${namespace}.draft`);
    }
    saveConfig(null);
  }

  const time = h('input', { type: 'time', id: 'time', class: 'time', value: '20:30' });
  const section = (title, ...children) => h('section', { class: 'setting' }, h('h2', {}, title), children);

  root.append(...[
    h('h1', {}, 'Profile'),

    section('Storage',
      h('p', {}, 'Private repo ', h('b', {}, `${config.owner}/${config.repo}`)),
      h('p', {}, 'New moments send to GitHub by themselves. Sync with GitHub brings in the ones from your other devices.'),
      h('p', {}, h('b', {}, 'Deleting does not travel. '), 'Deleting a moment here removes it from this device and GitHub. Copies on your other devices stay until you delete them there too.'),
      status,
      h('div', { class: 'actions' },
        syncButton(store),
        h('a', { class: 'secondary', href: '#/setup' }, 'Change key or repo'),
        h('button', { type: 'button', class: 'link danger', onclick: disconnect }, 'Disconnect'))),

    section('Names',
      h('p', { id: 'names-hint' }, 'The people you want to see in Patterns. Separate them with commas.'),
      h('label', { class: 'sr-only', for: 'names' }, 'Names'),
      h('input', {
        id: 'names', class: 'text', type: 'text', autocomplete: 'off', autocapitalize: 'words',
        'aria-describedby': 'names-hint', value: loadNames(namespace).join(', '), placeholder: 'Maya, Theo',
        onchange: (e) => { e.target.value = saveNames(namespace, e.target.value).join(', '); toast('Names saved'); },
      })),

    section('Daily reminder',
      h('p', {}, 'Adds a repeating event to your calendar. The app itself never sends notifications.'),
      h('div', { class: 'actions' },
        h('label', { class: 'sr-only', for: 'time' }, 'Reminder time'), time,
        h('button', {
          type: 'button', class: 'secondary',
          onclick: () => {
            const url = `${location.origin}${location.pathname}`;
            download('moment-log-reminder.ics', 'text/calendar', reminderIcs({ time: time.value || '20:30', url, start: localDate() }));
            toast('Open the file to add it to your calendar.');
          },
        }, 'Get calendar file'))),

    section('Your data',
      h('p', {}, 'Download everything on this device.'),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'secondary', onclick: () => download(`moments-${localDate()}.md`, 'text/markdown', allAsMarkdown(store.all())) }, 'Markdown'),
        h('button', { type: 'button', class: 'secondary', onclick: () => download(`moments-${localDate()}.json`, 'application/json', allAsJson(store.all())) }, 'JSON'))),

    section('Old memories',
      h('p', {}, 'Pick a thing, then recall the first, last, best and worst moment tied to it.'),
      h('div', { class: 'actions' }, h('a', { class: 'secondary', href: '#/dig' }, 'Dig for old moments'))),
  ]);

  drawStatus();
  return store.subscribe(drawStatus);
}
