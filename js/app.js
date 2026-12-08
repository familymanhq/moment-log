import { createStore } from './store.js';
import { createGitHubBackend } from './storage/github.js';
import { createDemoBackend } from './storage/demo.js';
import { h, icon, toast } from './ui.js';
import { captureView } from './views/capture.js';
import { reflectView } from './views/reflect.js';
import { setupView } from './views/setup.js';
import { pastView } from './views/past.js';
import { momentView } from './views/moment.js';
import { patternsView } from './views/patterns.js';
import { settingsView } from './views/settings.js';
import { digView } from './views/dig.js';

const CONFIG = 'ml.config';
const readConfig = () => { try { return JSON.parse(localStorage.getItem(CONFIG)); } catch { return null; } };
const config = readConfig();
const namespace = config?.mode === 'github' ? `gh:${config.owner}/${config.repo}`.toLowerCase() : 'demo';

const store = config && createStore({
  kv: localStorage,
  namespace,
  backend: config.mode === 'github' ? createGitHubBackend(config) : createDemoBackend({ kv: localStorage }),
});

function saveConfig(next) {
  if (next) localStorage.setItem(CONFIG, JSON.stringify(next));
  else localStorage.removeItem(CONFIG);
  // A fresh load is the simplest way to rebuild everything on the new storage.
  history.replaceState(null, '', `${location.pathname}#/`);
  location.reload();
}

const ctx = { store, config, namespace, saveConfig };

const ROUTES = {
  '': captureView,
  reflect: reflectView,
  setup: setupView,
  past: pastView,
  m: momentView,
  patterns: patternsView,
  settings: settingsView,
  dig: digView,
};
const TABS = [
  ['', 'Capture', 'pen'],
  ['past', 'Past', 'list'],
  ['patterns', 'Patterns', 'bars'],
];

const main = document.getElementById('main');
const nav = document.getElementById('nav');
const statusEl = document.getElementById('status');
let cleanup = null;

function render() {
  const [name = '', arg, mode] = location.hash.replace(/^#\/?/, '').split('/');
  const route = !config ? 'setup' : name in ROUTES ? name : '';
  cleanup?.();
  main.replaceChildren();
  document.body.dataset.route = route || 'capture';
  let value = arg;
  try { value = arg && decodeURIComponent(arg); } catch { /* keep as typed */ }
  cleanup = ROUTES[route](main, ctx, value, mode) || null;
  document.body.dataset.mode = mode || '';

  const tab = route === 'm' ? 'past' : route;
  nav.replaceChildren(...TABS.map(([key, label, ico]) =>
    h('a', { href: `#/${key}`, 'aria-current': tab === key ? 'page' : false }, icon(ico), h('span', {}, label))));
  window.scrollTo(0, 0);
}

function drawStatus() {
  if (!config) return statusEl.replaceChildren();
  if (config.mode === 'demo') {
    return statusEl.replaceChildren(h('a', { class: 'pill', href: '#/setup' }, 'Sample mode. Connect GitHub'));
  }
  const waiting = store.pendingCount();
  const { state, message } = store.status;
  const count = waiting ? `${waiting} not in GitHub yet` : '';
  let node = null;
  if (state === 'error') node = h('button', { type: 'button', class: 'pill error', onclick: () => toast(message, { label: 'Fix', run: () => { location.hash = '#/setup'; } }) }, count || 'Sync problem');
  else if (state === 'offline') node = h('span', { class: 'pill warn' }, count ? `Offline. ${count}` : 'Offline');
  else if (waiting) node = h('span', { class: 'pill warn' }, state === 'syncing' ? 'Sending' : count);
  statusEl.replaceChildren(...(node ? [node] : []));
}

window.addEventListener('hashchange', render);

if (store) {
  let lastError = '';
  store.subscribe((e) => {
    drawStatus();
    if (e.conflict) toast('That moment was also edited elsewhere. Both versions were kept.');
    if (e.status && store.status.state === 'error' && store.status.message !== lastError) {
      lastError = store.status.message;
      toast(lastError);
    }
  });

  store.sync();
  window.addEventListener('online', () => store.sync());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') store.sync();
    else if (store.pendingCount()) store.sync({ pull: false });
  });
  setInterval(() => { if (store.pendingCount() && document.visibilityState === 'visible') store.sync({ pull: false }); }, 30_000);
  window.addEventListener('storage', drawStatus);
}

// Text shared into the app from elsewhere on the phone becomes a draft.
const shared = new URLSearchParams(location.search);
const sharedText = [shared.get('title'), shared.get('text'), shared.get('url')].filter(Boolean).join('\n');
if (sharedText && config) {
  const key = `ml.${namespace}.draft`;
  let draft = {};
  try { draft = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* none */ }
  localStorage.setItem(key, JSON.stringify({ ...draft, story: [draft.story, sharedText].filter(Boolean).join('\n\n') }));
  history.replaceState(null, '', `${location.pathname}#/`);
}

drawStatus();
render();

// Offline support. Skipped on localhost so edits show up while developing (add ?sw=1 to test it).
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && (!local || shared.has('sw'))) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
