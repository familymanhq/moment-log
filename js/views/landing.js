import { benefits, inspiration } from '../about.js';
import { h } from '../ui.js';

export function landing(steps) {
  // Buttons, not #links: the app uses the address for its own screens.
  const jump = (section) => () => {
    section.querySelector('h2').focus({ preventScroll: true });
    const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  };
  const heading = (id, text) => h('h2', { id, tabindex: '-1' }, text);

  const why = h('section', { class: 'band', 'aria-labelledby': 'why-h' },
    h('div', { class: 'col narrow' }, heading('why-h', 'Remember your moments'), benefits()));
  const setUp = h('section', { class: 'band', 'aria-labelledby': 'setup-h' },
    h('div', { class: 'col narrow' },
      heading('setup-h', 'Set it up'),
      h('p', {}, 'A few minutes and a free GitHub account. Once on each device.'),
      h('p', {}, 'Your moments stay on your device and in a private repo you own.'),
      steps));

  return h('div', { class: 'landing' },
    h('header', { class: 'bar' },
      h('span', { class: 'wordmark' }, 'Moment Log'),
      h('button', { type: 'button', class: 'secondary', onclick: jump(setUp) }, 'Set it up')),

    h('section', { class: 'band hero' },
      h('div', { class: 'col narrow' },
        h('h1', {}, 'Remember your days,', h('br'), 'one moment at a time'),
        h('p', {}, 'Catch the moment while you still remember it.'),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'primary', onclick: jump(setUp) }, 'Start your log')))),

    h('section', { class: 'band grey' },
      h('div', { class: 'col narrow' },
        h('p', { class: 'big' }, 'If you had to tell one story from today,', h('br'), 'what would it be?'))),

    why,

    h('section', { class: 'band rule', 'aria-labelledby': 'from-h' },
      h('div', { class: 'col narrow' }, heading('from-h', 'Where it comes from'), inspiration())),

    setUp);
}
