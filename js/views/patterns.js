// Counting only. The goal at the top is the one in the PRD.

import { localDate } from '../format.js';
import { calendar, nameCounts, stats, trial } from '../insights.js';
import { h, dateLabel, loadNames, shiftDays, toDate } from '../ui.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function goal(label, value, target) {
  const bar = h('i', {});
  bar.style.width = `${Math.min(100, (value / target) * 100)}%`;
  return h('div', { class: 'goal' },
    h('div', { class: 'goal-head' }, h('span', {}, label), h('span', {}, h('b', {}, String(value)), ` of ${target}`)),
    h('div', { class: 'meter', role: 'img', 'aria-label': `${label}: ${value} of ${target}` }, bar));
}

function heat(moments) {
  const weeks = calendar(moments, localDate());
  const readout = h('p', { class: 'field-note readout', role: 'status' }, 'Tap a day to see it.');
  const month = (w) => toDate(w[0].date).toLocaleDateString(undefined, { month: 'short' });

  const grid = h('div', { class: 'heat' }, weeks.map((week, i) =>
    h('div', { class: 'week' },
      h('span', { class: 'month-label' }, i === 0 || month(week) !== month(weeks[i - 1]) ? month(week) : ''),
      week.map((d) => d.future
        ? h('span', { class: 'day future' })
        : h('button', {
          type: 'button', class: `day level-${Math.min(d.count, 3)}`,
          'aria-label': `${dateLabel(d.date)}: ${plural(d.count, 'moment')}`,
          onclick: () => {
            const first = moments.find((m) => m.date === d.date);
            readout.replaceChildren(`${dateLabel(d.date)}: ${plural(d.count, 'moment')}. `,
              ...(first ? [h('a', { href: `#/m/${first.id}` }, 'Open')] : []));
          },
        })))));
  // Newest weeks are on the right; start there on narrow screens.
  requestAnimationFrame(() => { grid.scrollLeft = grid.scrollWidth; });
  return [grid, readout];
}

function namesSection(moments, names, today) {
  if (!names.length) {
    return h('p', { class: 'field-note' }, 'Add the people you want to watch for in ', h('a', { href: '#/settings' }, 'Settings'), '.');
  }
  const counts = nameCounts(moments, names, today);
  return h('ul', { class: 'names' }, counts.map((c) =>
    h('li', {},
      h('a', { href: `#/past/${encodeURIComponent(c.name)}` },
        h('span', { class: 'name' }, c.name),
        h('span', { class: 'n' }, c.count ? `${plural(c.count, 'moment')}, ${c.recent} in the last 30 days` : 'Not yet')))));
}

export function patternsView(root, { store, namespace }) {
  const body = h('div', { class: 'patterns' });
  const names = loadNames(namespace);

  function draw() {
    const moments = store.all();
    if (!moments.length) {
      body.replaceChildren(h('p', { class: 'empty' }, 'Patterns show up once you have saved a few moments. ', h('a', { href: '#/' }, 'Capture one.')));
      return;
    }
    const today = localDate();
    const s = stats(moments, today);
    const t = trial(moments, today);

    // The day 14 check from the PRD: 7 or more days with a moment by then.
    const check = t.day >= 14 && !t.done && h('p', { class: `field-note${t.days14 < 7 ? ' warn' : ''}` },
      `Day 14 check: ${t.days14} of 14 days. `,
      t.days14 >= 7 ? 'On track.' : 'Fix the habit or the capture flow before adding features.');

    const goals = t.done
      ? [h('h2', { id: 'g-h' }, 'Last 30 days'),
        goal('Days with a moment', s.daysIn30, 20),
        h('p', { class: 'field-note' }, `First 30 days: ${t.days} of 30 days with a moment.`)]
      : [h('h2', { id: 'g-h' }, `First 30 days: day ${t.day}`),
        goal('Days with a moment', t.days, 20),
        t.day < 14 && h('p', { class: 'field-note' }, `Day 14 check: 7 days with a moment by ${dateLabel(shiftDays(t.start, 13))}.`)];

    body.replaceChildren(
      h('section', { 'aria-labelledby': 'g-h' },
        goals,
        check,
        h('p', { class: 'field-note' },
          `${plural(s.total, 'moment')} in all.${s.streak > 1 ? ` ${s.streak} days in a row.` : ''}`)),
      h('section', { 'aria-labelledby': 'c-h' }, h('h2', { id: 'c-h' }, 'Days'), heat(moments)),
      h('section', { 'aria-labelledby': 'n-h' }, h('h2', { id: 'n-h' }, 'Names'), namesSection(moments, names, today)),
    );
  }

  root.append(h('h1', {}, 'Patterns'), body);
  draw();
  return store.subscribe((e) => { if (!e.status) draw(); });
}
