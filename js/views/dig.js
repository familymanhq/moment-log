// "First, Last, Best, Worst": pick a thing from your life, then write that memory.
// Memories are written here, not on the capture screen, and have no date unless you add one.

import { h, autoGrow, dateField, icon, toast } from '../ui.js';

export const THINGS = [
  'pet', 'car', 'bike', 'job', 'boss', 'paycheck', 'interview', 'teacher', 'school day', 'camp',
  'house', 'bedroom', 'roommate', 'neighbor', 'move', 'friend', 'date', 'kiss', 'fight', 'phone call',
  'trip', 'road trip', 'flight', 'birthday', 'holiday', 'gift', 'meal', 'time cooking', 'family dinner', 'wedding',
  'concert', 'performance', 'game', 'team', 'swim', 'snow day', 'haircut', 'phone', 'big purchase', 'hospital visit',
  'kitchen', 'backyard', 'couch', 'bed', 'chair', 'desk', 'window', 'front door', 'garage', 'porch',
  'shoes', 'jacket', 'hat', 'uniform', 'outfit', 'backpack', 'wallet', 'watch', 'key', 'glasses',
  'book', 'movie', 'song', 'album', 'TV show', 'video game', 'board game', 'toy', 'stuffed animal', 'photo',
  'letter', 'email', 'text message', 'apology', 'compliment', 'promise', 'secret', 'surprise', 'goodbye', 'joke',
  'classroom', 'test', 'class', 'field trip', 'library visit', 'coworker', 'meeting', 'presentation', 'project', 'day off',
  'park', 'beach', 'hike', 'drive', 'train ride', 'bus ride', 'hotel', 'restaurant', 'dessert', 'storm',
];
const KINDS = ['First', 'Last', 'Best', 'Worst'];

// Three at a time, never one of the three just shown.
export function pickThree(previous = [], rand = Math.random) {
  const pool = THINGS.filter((t) => !previous.includes(t));
  return Array.from({ length: 3 }, () => pool.splice(Math.floor(rand() * pool.length), 1)[0]);
}

// Stands for whatever the person picked by looking around. They name it in the memory itself.
const SEEN = 'thing';

// Kept while the app is open, so Back shows the same three.
let choices = null;

const back = (href, label) => h('a', { class: 'link', href }, icon('back'), label);
const thingHref = (thing) => `#/dig/${encodeURIComponent(thing)}`;

function chooseThing(root) {
  choices ||= pickThree();
  const list = h('div', { class: 'dig-list' });
  const draw = () => list.replaceChildren(...choices.map((t) =>
    h('a', { class: 'secondary wide', href: thingHref(t) }, t[0].toUpperCase() + t.slice(1))));
  root.append(
    h('header', { class: 'page-head' },
      h('h1', {}, 'Dig (experimental)'),
      h('p', {}, 'Pick something. Recall the first, last, best or worst.')),
    h('div', {}, list,
      h('button', { type: 'button', class: 'link', onclick: () => { choices = pickThree(choices); draw(); } }, 'Show 3 others')),
    h('div', {},
      h('p', { class: 'field-note' }, 'Or look around you and choose one thing.'),
      h('a', { class: 'link', href: thingHref(SEEN) }, 'I picked one')),
  );
  draw();
}

function chooseKind(root, thing) {
  root.append(
    h('div', { class: 'moment-top' }, back('#/dig', 'Back')),
    h('header', { class: 'page-head' }, h('h1', {}, `Your ${thing}`), h('p', {}, thing === SEEN
      ? 'Keep it in view. Which one do you remember?'
      : 'Which one do you remember?')),
    h('div', { class: 'dig-list' }, KINDS.map((kind) =>
      h('a', { class: 'secondary wide', href: `${thingHref(thing)}/${kind}` }, `${kind} ${thing}`))),
  );
}

function write(root, { store, namespace }, thing, kind) {
  const prompt = `${kind} ${thing}`;
  const KEY = `ml.${namespace}.memory`; // drafts, one per prompt
  const drafts = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const draft = drafts()[prompt] || {};
  let when = draft.date || '';

  function keep() {
    const all = drafts();
    if (area.value.trim()) all[prompt] = { story: area.value, date: when };
    else delete all[prompt];
    localStorage.setItem(KEY, JSON.stringify(all));
  }

  const save = h('button', { type: 'submit', class: 'primary' }, 'Save memory');
  const area = autoGrow(h('textarea', {
    id: 'memory', class: 'story-input', rows: '6', value: draft.story || '',
    placeholder: thing === SEEN ? 'What is it, and what do you remember?' : 'What do you remember?', autocapitalize: 'sentences', spellcheck: 'true',
    oninput: () => { keep(); save.disabled = !area.value.trim(); },
  }));
  save.disabled = !area.value.trim();

  function submit() {
    const story = area.value.trim();
    if (!story) return;
    let moment;
    try { moment = store.add({ story, date: when, memory: prompt }); }
    catch { toast('This device is out of storage. Your words are still in the box.'); return; }
    area.value = '';
    keep();
    store.sync().then(() => toast(store.get(moment.id)?.pending ? 'Saved in browser. Not in GitHub yet.' : 'Saved in browser and GitHub.'));
    location.hash = `#/reflect/${moment.id}`;
  }

  root.append(
    h('div', { class: 'moment-top' }, back(thingHref(thing), 'Back')),
    h('header', {}, h('span', { class: 'tag' }, 'Memory'), h('h1', {}, prompt)),
    h('form', { class: 'capture', onsubmit: (e) => { e.preventDefault(); submit(); } },
      h('div', { class: 'capture-top' },
        dateField(when, (iso) => { when = iso; keep(); }, { optional: true }),
        h('span', { class: 'hint' }, 'Blank is fine.')),
      h('label', { class: 'sr-only', for: 'memory' }, prompt),
      area,
      h('div', { class: 'save-bar' }, save)),
  );
}

export function digView(root, ctx, thing, kind) {
  if (!thing) chooseThing(root);
  else if (!KINDS.includes(kind)) chooseKind(root, thing);
  else write(root, ctx, thing, kind);
}
