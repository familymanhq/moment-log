import { GROUPS } from '../feelings.js';
import { NOTE_FIELDS, localDate } from '../format.js';
import { daysBefore, monthsBefore } from '../insights.js';
import { h, momentRow, pastSwitch, syncButton, toDate } from '../ui.js';

// Remembered while the app is open, so Back returns you to the same results.
const filter = { q: '', group: '', when: '' };

// Each jump shows a window of days around that point.
export const WHEN = [
  { key: 'recent', label: 'Recent', range: (today) => [daysBefore(today, 13), today] },
  { key: 'month', label: 'A month ago', range: (today) => around(monthsBefore(today, 1), 7) },
  { key: 'months', label: '3 months ago', range: (today) => around(monthsBefore(today, 3), 14) },
  { key: 'year', label: 'A year ago', range: (today) => around(monthsBefore(today, 12), 14) },
];
function around(iso, days) { return [daysBefore(iso, days), daysBefore(iso, -days)]; }

export function matches(m, { q, group, when }, today = localDate()) {
  if (group && !m.feelingGroups.includes(group)) return false;
  if (when) {
    const [from, to] = WHEN.find((w) => w.key === when).range(today);
    if (m.date < from || m.date > to) return false;
  }
  const text = [m.story, m.remindsOf, m.memory || '', m.feelings.join(' '), ...NOTE_FIELDS.map((f) => m.notes[f.key] || '')]
    .join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((term) => text.includes(term));
}

// The two-line preview should show the words you searched for.
function highlighter(q) {
  const terms = q.split(/\s+/).filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return undefined;
  const re = new RegExp(`(${terms.join('|')})`, 'i');
  return (text) => {
    const at = text.search(re);
    const from = at > 60 ? text.indexOf(' ', at - 40) + 1 : 0;
    const shown = (from ? '…' : '') + text.slice(from);
    return shown.split(new RegExp(re.source, 'ig')).map((part, i) => (i % 2 ? h('mark', {}, part) : part));
  };
}

export function pastView(root, { store }, query) {
  if (query) Object.assign(filter, { q: query, group: '', when: '' });
  const results = h('div', { class: 'results' });

  const search = h('input', {
    type: 'search', id: 'search', value: filter.q, placeholder: 'Search your moments', autocomplete: 'off',
    oninput: () => { filter.q = search.value; draw(); },
  });

  const toggle = (label, pressed, onclick, extra) =>
    h('button', { type: 'button', class: `filter ${extra || ''}`, 'aria-pressed': String(pressed), 'aria-label': label.aria || false, onclick },
      label.node);

  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter by feeling' });
  const when = h('div', { class: 'when', role: 'group', 'aria-label': 'Jump to a time' });
  function drawFilters() {
    filters.replaceChildren(
      ...GROUPS.map((g) => toggle(
        { aria: g.label, node: h('i', { class: 'dot big', title: g.label }) }, filter.group === g.key,
        () => { filter.group = filter.group === g.key ? '' : g.key; drawFilters(); draw(); }, g.key)),
    );
    when.replaceChildren(...WHEN.map((w) => toggle({ node: w.label }, filter.when === w.key,
      () => { filter.when = filter.when === w.key ? '' : w.key; drawFilters(); draw(); })));
  }

  function draw() {
    const all = store.all();
    const filtering = filter.q.trim() || filter.group || filter.when;
    const found = filtering ? all.filter((m) => matches(m, filter)) : all;
    const parts = [];

    if (!all.length) {
      parts.push(h('p', { class: 'empty' }, 'Nothing on this device yet. ', h('a', { href: '#/' }, 'Capture your first moment.')));
    } else if (!found.length) {
      parts.push(h('p', { class: 'empty' }, filter.when && !filter.q.trim() && !filter.group ? 'Nothing from around then.' : 'No moments match.'));
    }

    if (filtering && found.length) parts.push(h('p', { class: 'field-note' }, `${found.length} of ${all.length}`));

    const months = new Map();
    for (const m of found) {
      const key = m.date.slice(0, 7);
      if (!months.has(key)) months.set(key, []);
      months.get(key).push(m);
    }
    const hl = highlighter(filter.q);
    for (const [key, items] of months) {
      parts.push(h('section', {},
        h('h2', { class: 'month' }, key ? toDate(`${key}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'Memories, no date'),
        h('ul', { class: 'rows' }, items.map((m) => momentRow(m, { highlight: hl })))));
    }
    results.replaceChildren(...parts);
  }

  root.append(
    h('header', { class: 'past-head' },
      h('h1', {}, 'Past'),
      h('button', {
        type: 'button', class: 'link',
        onclick: () => {
          const all = store.all();
          if (all.length) location.hash = `#/m/${all[Math.floor(Math.random() * all.length)].id}`;
        },
      }, 'Surprise me')),
    pastSwitch('past'),
    h('div', { class: 'finder' },
      h('label', { class: 'sr-only', for: 'search' }, 'Search your moments'),
      search, when, filters),
    h('div', { class: 'actions' }, syncButton(store)),
    results,
  );
  drawFilters();
  draw();
  return store.subscribe((e) => { if (!e.status) draw(); });
}
