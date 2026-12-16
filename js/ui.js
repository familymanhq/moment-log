// Small DOM and date helpers shared by the screens.
// Text always goes in as text nodes, never as HTML.

import { localDate, toDate, shiftDays } from './format.js';

export { toDate, shiftDays };

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== false && c != null));
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7.4-3.5-.1 1.2 2 1.6-2 3.4-2.4-1-2 1.2-.4 2.6h-5l-.4-2.6-2-1.2-2.4 1-2-3.4 2-1.6a8 8 0 0 1 0-2.4l-2-1.6 2-3.4 2.4 1 2-1.2.4-2.6h5l.4 2.6 2 1.2 2.4-1 2 3.4-2 1.6.1 1.2Z',
  pen: 'M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4m6-4v4',
  back: 'M15 5l-7 7 7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4',
  check: 'M5 13l4 4L19 7',
};

export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

export function dateLabel(iso) {
  if (!iso) return 'No date';
  const today = localDate();
  if (iso === today) return 'Today';
  if (iso === shiftDays(today, -1)) return 'Yesterday';
  const opts = { weekday: 'short', month: 'short', day: 'numeric' };
  if (iso.slice(0, 4) !== today.slice(0, 4)) opts.year = 'numeric';
  return toDate(iso).toLocaleDateString(undefined, opts);
}

// Grows a textarea with its content where CSS field-sizing is missing.
export function autoGrow(textarea) {
  const fit = () => {
    if (CSS.supports('field-sizing', 'content')) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight + 2}px`;
  };
  textarea.addEventListener('input', fit);
  requestAnimationFrame(fit);
  return textarea;
}

let toastTimer;
export function toast(message, action) {
  const host = document.getElementById('toast');
  host.replaceChildren(h('span', {}, message));
  if (action) {
    host.append(h('button', { type: 'button', class: 'link', onclick: () => { host.classList.remove('on'); action.run(); } }, action.label));
  }
  host.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => host.classList.remove('on'), action ? 8000 : 3500);
}

// Past has two views of the same moments.
export function pastSwitch(current) {
  return h('nav', { class: 'segmented', 'aria-label': 'Past views' },
    [['past', 'Moments'], ['patterns', 'Patterns']].map(([key, label]) =>
      h('a', { href: `#/${key}`, 'aria-current': key === current ? 'page' : false }, label)));
}

// Sends what is waiting, then brings in everything from GitHub.
export function syncButton(store) {
  const button = h('button', {
    type: 'button', class: 'secondary',
    onclick: async () => {
      button.disabled = true;
      button.textContent = 'Syncing';
      const got = await store.sync({ pull: true });
      button.disabled = false;
      button.textContent = 'Sync with GitHub';
      if (!got) toast(store.status.message || 'Could not sync.');
      else if (got.added) toast(`Brought in ${got.added} ${got.added === 1 ? 'moment' : 'moments'}.`);
      else toast(got.updated ? 'Updated from GitHub.' : 'Already up to date.');
    },
  }, 'Sync with GitHub');
  return button;
}

// A date shown as a plain button that opens the native picker.
export function dateField(value, onPick, { optional = false } = {}) {
  const text = h('span', {}, dateLabel(value));
  const input = h('input', {
    type: 'date', class: 'date-native', value, max: localDate(), tabindex: '-1', 'aria-hidden': 'true',
    onchange: () => {
      if ((!input.value && !optional) || input.value > localDate()) input.value = localDate();
      show(input.value);
      onPick(input.value);
    },
  });
  const button = h('button', {
    type: 'button', class: 'date-button',
    onclick: () => { try { input.showPicker(); } catch { input.focus(); input.click(); } },
  }, icon('calendar'), text);
  function show(iso) {
    text.textContent = iso ? dateLabel(iso) : 'Add a date';
    button.setAttribute('aria-label', iso ? `Date: ${dateLabel(iso)}. Change date` : 'Add a date');
  }
  show(value);
  const wrap = h('span', { class: 'date-field' }, button, input);
  wrap.set = (iso) => { input.value = iso; show(iso); };
  return wrap;
}

export function momentRow(m, { showDate = true, highlight } = {}) {
  return h('li', {},
    h('a', { class: 'row', href: `#/m/${m.id}` },
      h('span', { class: 'row-meta' },
        m.memory && h('span', { class: 'tag' }, 'Memory'),
        showDate && m.date && h('span', {}, dateLabel(m.date)),
        m.memory && h('span', {}, m.memory),
        m.feelingGroups.length > 0 && h('span', { class: 'dots', role: 'img', 'aria-label': m.feelings.join(', ') || 'feeling noted' },
          m.feelingGroups.map((g) => h('i', { class: `dot ${g}` }))),
        m.feelings.length > 0 && h('span', { class: 'row-feelings', 'aria-hidden': 'true' }, m.feelings.slice(0, 2).join(', ')),
        m.pending && h('span', { class: 'tag warn' }, 'Waiting to sync')),
      h('span', { class: 'row-text' }, highlight ? highlight(m.story) : m.story)));
}

// The people you want to watch for, kept on this device.
export function loadNames(namespace) {
  const saved = localStorage.getItem(`ml.${namespace}.names`);
  return (saved || '').split(',').map((s) => s.trim()).filter(Boolean);
}

export function saveNames(namespace, text) {
  const names = [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))];
  localStorage.setItem(`ml.${namespace}.names`, names.join(', '));
  return names;
}
