import { h, dateLabel, icon } from '../ui.js';
import { momentFields } from './editor.js';

export function reflectView(root, { store }, id) {
  const moment = store.get(id);
  if (!moment) { location.replace('#/'); return; }

  const fields = momentFields(store, moment);

  root.append(
    h('header', { class: 'saved-head' },
      h('h1', {}, h('span', { class: 'saved-mark' }, icon('check')), 'Saved'),
      h('p', {}, `${moment.memory || dateLabel(moment.date)}. Both questions below are optional.`)),
    h('div', { class: 'reflect' }, fields.nodes),
    h('div', { class: 'save-bar' },
      fields.state,
      h('a', { class: 'primary', href: moment.memory ? '#/dig' : '#/' }, 'Done')),
  );

  return () => fields.close();
}
