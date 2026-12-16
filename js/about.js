import { h } from './ui.js';

// Shown on the first visit and again in Profile.
const BENEFITS = [
  ['Build a bank of stories', 'Your life is full of them. Keep them so you remember'],
  ['See your patterns', 'Over time, you notice what keeps showing and learn about yourself'],
  ['Slow time down', 'Your days stop blurring together'],
];

export const benefits = () => h('ul', { class: 'benefits' },
  BENEFITS.map(([title, line]) => h('li', {}, h('b', {}, title), h('span', {}, line))));

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

export const inspiration = () => h('div', { class: 'inspiration' },
  h('p', {}, 'Inspired by ', link('https://matthewdicks.com/', 'Matthew Dicks'), ' and his Homework for Life, from the book Storyworthy.'),
  h('p', { class: 'field-note' }, 'Moment Log is an independent project. It is not affiliated with Matthew Dicks.'));
