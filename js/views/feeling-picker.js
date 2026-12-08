// Two steps: pick a color on the 2x2, then pick any of its eight words.

import { GROUPS, groupByKey } from '../feelings.js';
import { h, icon } from '../ui.js';

export function feelingPicker({ groups, words }, onChange) {
  let picked = new Set(groups);
  let chosen = new Set(words);
  let open = null;
  const root = h('div', { class: 'picker' });

  const commit = () => onChange({
    feelingGroups: GROUPS.map((g) => g.key).filter((k) => picked.has(k)),
    feelings: [...chosen],
  });

  function colorStep(focusKey) {
    const grid = h('div', { class: 'quad' }, GROUPS.map((g) => {
      const count = g.words.filter((w) => chosen.has(w)).length;
      return h('button', {
        type: 'button', class: `orb ${g.key}`, 'data-key': g.key,
        'aria-label': `${g.label}${picked.has(g.key) ? `, selected, ${count} words` : ''}`,
        'aria-pressed': String(picked.has(g.key)),
        onclick: () => { picked.add(g.key); open = g.key; commit(); render(); },
      }, picked.has(g.key) && (count ? h('b', {}, String(count)) : icon('check')));
    }));

    root.replaceChildren(
      h('div', { class: 'quad-frame' },
        h('span', { class: 'axis top' }, 'High energy'),
        h('span', { class: 'axis left' }, 'Unpleasant'),
        grid,
        h('span', { class: 'axis right' }, 'Pleasant'),
        h('span', { class: 'axis bottom' }, 'Low energy')),
      h('p', { class: 'chosen', hidden: chosen.size === 0 }, [...chosen].join(', ')),
    );
    if (focusKey) grid.querySelector(`[data-key="${focusKey}"]`)?.focus({ preventScroll: true });
  }

  function wordStep() {
    const g = groupByKey(open);
    const back = () => { const key = open; open = null; render(key); };
    root.replaceChildren(
      h('div', { class: 'words-head' },
        h('button', { type: 'button', class: 'link back', onclick: back }, icon('back'), 'Colors'),
        h('span', { class: 'words-title' }, h('i', { class: `dot ${g.key}` }), g.label)),
      h('div', { class: 'words', role: 'group', 'aria-label': g.label },
        g.words.map((word) => h('button', {
          type: 'button', class: `word ${g.key}`, 'aria-pressed': String(chosen.has(word)),
          onclick: (e) => {
            chosen.has(word) ? chosen.delete(word) : chosen.add(word);
            e.currentTarget.setAttribute('aria-pressed', String(chosen.has(word)));
            commit();
          },
        }, word))),
      h('button', {
        type: 'button', class: 'link subtle',
        onclick: () => { picked.delete(g.key); g.words.forEach((w) => chosen.delete(w)); commit(); back(); },
      }, 'Remove this color'),
    );
  }

  const render = (focusKey) => (open ? wordStep() : colorStep(focusKey));
  render();
  return root;
}
