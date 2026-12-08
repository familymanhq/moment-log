// "First, Last, Best, Worst": pick a thing, remember four moments about it.

import { h, icon } from '../ui.js';

const THINGS = ['pet', 'kiss', 'car', 'job', 'teacher', 'trip', 'fight', 'gift', 'house', 'injury',
  'concert', 'meal', 'boss', 'neighbor', 'birthday', 'game', 'move', 'phone call'];
const KINDS = ['First', 'Last', 'Best', 'Worst'];

export function digView(root, { namespace }) {
  let thing = THINGS[Math.floor(Math.random() * THINGS.length)];
  const list = h('div', { class: 'dig-list' });
  const custom = h('input', {
    type: 'text', id: 'thing', value: thing, autocomplete: 'off', autocapitalize: 'off',
    oninput: () => { thing = custom.value.trim(); draw(); },
  });

  function start(kind) {
    const key = `ml.${namespace}.draft`;
    let draft = {};
    try { draft = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* none */ }
    const lead = `${kind} ${thing}: `;
    localStorage.setItem(key, JSON.stringify({ ...draft, story: draft.story ? `${draft.story}\n\n${lead}` : lead }));
    location.hash = '#/';
  }

  function draw() {
    list.replaceChildren(...KINDS.map((kind) =>
      h('button', { type: 'button', class: 'secondary wide', disabled: !thing, onclick: () => start(kind) }, `${kind} ${thing}`)));
  }

  root.append(
    h('div', { class: 'moment-top' }, h('a', { class: 'link', href: '#/settings' }, icon('back'), 'Back')),
    h('header', { class: 'page-head' },
      h('h1', {}, 'Dig for old moments'),
      h('p', {}, 'Pick a thing. Recall the first, last, best and worst. Set the date on the capture screen if you know it.')),
    h('div', {}, h('label', { class: 'field-label', for: 'thing' }, 'Thing'), custom,
      h('button', {
        type: 'button', class: 'link',
        onclick: () => {
          const others = THINGS.filter((t) => t !== thing);
          thing = others[Math.floor(Math.random() * others.length)];
          custom.value = thing;
          draw();
        },
      }, 'Another one')),
    list,
  );
  draw();
}
