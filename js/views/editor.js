// The editable parts of a saved moment. Every change is kept on the device at once;
// GitHub gets one update after you pause or leave.

import { h, autoGrow, toast } from '../ui.js';
import { feelingPicker } from './feeling-picker.js';

export function momentFields(store, moment) {
  let syncTimer;
  let dirty = false;
  const state = h('span', { class: 'save-state', role: 'status' });

  function drawState() {
    const m = store.get(moment.id);
    if (!m) return;
    const { state: s, message } = store.status;
    state.className = `save-state${m.pending ? ' warn' : ''}`;
    state.textContent = !m.pending ? 'Saved'
      : s === 'syncing' ? 'Saving'
      : s === 'error' ? `Kept on this device. ${message}`
      : s === 'offline' ? 'Kept on this device. Will send when online.'
      : 'Kept on this device';
  }

  function change(patch) {
    try { store.update(moment.id, patch); }
    catch { toast('This device is out of storage. That change was not kept.'); return; }
    dirty = true;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(flush, 4000);
  }

  function flush() {
    clearTimeout(syncTimer);
    if (!dirty) return;
    dirty = false;
    store.sync({ pull: false });
  }

  const story = autoGrow(h('textarea', {
    id: 'edit-story', class: 'story-input compact', rows: '3', value: moment.story,
    oninput: () => {
      const empty = !story.value.trim();
      warning.hidden = !empty;
      if (!empty) change({ story: story.value });
    },
  }));
  const warning = h('p', { class: 'field-note warn', hidden: true }, 'An empty story is not saved. The last version is still there.');

  const picker = feelingPicker({ groups: moment.feelingGroups, words: moment.feelings }, change);

  const reminds = autoGrow(h('textarea', {
    id: 'reminds', class: 'story-input compact', rows: '3', value: moment.remindsOf,
    placeholder: 'Talk it out, or leave it blank',
    oninput: () => change({ remindsOf: reminds.value }),
  }));

  const nodes = [
    h('section', {},
      h('label', { class: 'field-label', for: 'edit-story' }, 'Your moment'),
      story, warning),
    h('section', { 'aria-labelledby': 'feel-h' },
      h('h2', { id: 'feel-h', class: 'question' }, 'What did you actually feel?'),
      picker),
    h('section', {},
      h('label', { class: 'question', for: 'reminds' }, 'Does this remind you of another moment in your past? What was it?'),
      reminds),
  ];

  const unsubscribe = store.subscribe(drawState);
  drawState();
  return {
    nodes,
    state,
    change,
    close() { flush(); unsubscribe(); },
  };
}
