import { localDate } from '../format.js';
import { h, autoGrow, dateField, toast } from '../ui.js';

const TIPS = [
  ['The incident', 'who, where, what, when'],
  ['The senses', 'what you saw, heard, felt in your body, smelled'],
  ['The people', 'what each one wanted, and how it looked to them'],
];

const isTouch = () => matchMedia('(pointer: coarse)').matches;

function micHint() {
  if (isTouch()) return 'Tap here, then the mic on your keyboard.';
  if (/Windows/.test(navigator.userAgent)) return 'Press Windows key + H and talk, or type.';
  return 'Dictate or type.';
}

export function captureView(root, { store, namespace }) {
  const DRAFT = `ml.${namespace}.draft`;
  const TIPS_KEY = 'ml.tips';
  let draft = {};
  try { draft = JSON.parse(localStorage.getItem(DRAFT)) || {}; } catch { /* start fresh */ }

  const keep = () => {
    if (area.value.trim()) {
      draft = { story: area.value, date: draft.date || localDate() };
      localStorage.setItem(DRAFT, JSON.stringify(draft));
    } else {
      draft = {};
      localStorage.removeItem(DRAFT);
    }
  };

  const date = dateField(draft.date || localDate(), (iso) => {
    draft.date = iso;
    if (area.value.trim()) keep();
  });

  const words = h('span', { class: 'count', 'aria-live': 'off' });
  const save = h('button', { type: 'submit', class: 'primary', disabled: true }, 'Save moment');

  const area = autoGrow(h('textarea', {
    id: 'story', class: 'story-input', rows: '6', value: draft.story || '',
    placeholder: 'What happened?', 'aria-describedby': 'mic-hint',
    autocapitalize: 'sentences', spellcheck: 'true', enterkeyhint: 'enter',
    oninput: () => { keep(); refresh(); },
    onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } },
  }));

  function refresh() {
    const text = area.value.trim();
    save.disabled = !text;
    const n = text ? text.split(/\s+/).length : 0;
    words.textContent = n ? `${n} ${n === 1 ? 'word' : 'words'}, kept as a draft` : '';
  }

  function submit() {
    const story = area.value.trim();
    if (!story) return;
    let moment;
    try {
      moment = store.add({ story, date: draft.date || localDate() });
    } catch {
      toast('This device is out of storage. Your words are still in the box.');
      return;
    }
    localStorage.removeItem(DRAFT);
    draft = {};
    area.value = '';
    navigator.vibrate?.(12);
    // One message, once we know whether it reached GitHub.
    store.sync({ pull: false }).then(() => {
      if (namespace === 'demo') toast('Saved in browser.');
      else if (store.get(moment.id)?.pending) toast('Saved in browser. Not in GitHub yet.');
      else toast('Saved in browser and GitHub.');
    });
    location.hash = `#/reflect/${moment.id}`;
  }

  const tips = h('details', {
    class: 'tips', open: localStorage.getItem(TIPS_KEY) !== 'closed',
    ontoggle: (e) => localStorage.setItem(TIPS_KEY, e.target.open ? 'open' : 'closed'),
  },
  h('summary', {}, 'Story tips'),
  h('dl', {}, TIPS.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));

  const below = h('div', { class: 'below' });

  // Capture stays bare: only the evening nudge, never old moments.
  function drawBelow() {
    const nothingToday = !store.all().some((m) => m.date === localDate());
    below.replaceChildren(...(nothingToday && new Date().getHours() >= 18
      ? [h('p', { class: 'nudge' }, 'Nothing logged today. What is one thing from today you would tell at dinner?')]
      : []));
  }

  root.append(
    h('h1', { class: 'sr-only' }, 'Capture a moment'),
    h('form', { class: 'capture', onsubmit: (e) => { e.preventDefault(); submit(); } },
      h('div', { class: 'capture-top' }, date, h('span', { id: 'mic-hint', class: 'hint' }, micHint())),
      h('label', { class: 'sr-only', for: 'story' }, 'Your moment'),
      area,
      h('div', { class: 'save-bar' }, words, save)),
    tips,
    below,
  );

  refresh();
  drawBelow();
  if (!isTouch()) requestAnimationFrame(() => area.focus({ preventScroll: true }));

  // Phone keyboards can close the app without warning.
  const onHide = () => keep();
  window.addEventListener('pagehide', onHide);
  const onShow = () => {
    if (document.visibilityState !== 'visible') return;
    date.querySelector('input').max = localDate();
    date.set(draft.date || localDate());
    drawBelow();
  };
  document.addEventListener('visibilitychange', onShow);
  const unsubscribe = store.subscribe(drawBelow);
  return () => {
    unsubscribe();
    window.removeEventListener('pagehide', onHide);
    document.removeEventListener('visibilitychange', onShow);
  };
}
