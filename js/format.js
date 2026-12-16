// A moment <-> one markdown file. Pure functions, no browser APIs.

const REMINDS = '## Reminds me of';
const NOTES = '## Story notes';
const HEADINGS = [REMINDS, NOTES];

// Dicks' order of work: know the ending, start at its opposite, then fill in.
export const NOTE_FIELDS = [
  { key: 'change', label: 'The ending', hint: 'The change or realization, in one sentence. Everything else serves it.' },
  { key: 'before', label: 'The opposite', hint: 'What were you like, or what did you believe, before it flipped?' },
  { key: 'opening', label: 'Opening scene', hint: 'A place and an action you could film. Start inside it.' },
  { key: 'beats', label: 'Beats', hint: 'Join them with "but" and "therefore". "And then" makes a list.' },
  { key: 'stakes', label: 'Stakes', hint: 'What is the listener waiting to find out?' },
];

const pad = (n, w = 2) => String(n).padStart(w, '0');

export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// A YYYY-MM-DD string as local midnight. Date-only strings parse as UTC otherwise.
export function toDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDays(iso, days) {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

export function localTimestamp(d = new Date()) {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const abs = Math.abs(off);
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function makeId(d = new Date(), rand = Math.random) {
  const suffix = Math.floor(rand() * 0x10000).toString(16).padStart(4, '0');
  return `${localDate(d)}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${suffix}`;
}

export function pathFor(id) {
  return `moments/${id.slice(0, 4)}/${id}.md`;
}

export function idFromPath(path) {
  const m = /^moments\/\d{4}\/([^/]+)\.md$/.exec(path);
  return m ? m[1] : null;
}

// An empty date means a memory with no known date. Leaving date out means today.
export function newMoment({ story, date, memory = '', now = new Date(), rand } = {}) {
  return {
    id: makeId(now, rand),
    date: date ?? localDate(now),
    memory,
    created: localTimestamp(now),
    feelingGroups: [],
    feelings: [],
    story: (story || '').trim(),
    remindsOf: '',
    notes: {},
    told: '',
    extra: [],
  };
}

const escapeHeadings = (text) =>
  text.split('\n').map((l) => (HEADINGS.includes(l.replace(/^\\+/, '').trimEnd()) ? `\\${l}` : l)).join('\n');
const unescapeHeadings = (text) =>
  text.split('\n').map((l) => (l.startsWith('\\') && HEADINGS.includes(l.replace(/^\\+/, '').trimEnd()) ? l.slice(1) : l)).join('\n');

export function serialize(m) {
  const front = [
    `date: ${m.date || 'unknown'}`,
    `created: ${m.created}`,
    `feeling_groups: [${m.feelingGroups.join(', ')}]`,
    `feelings: [${m.feelings.join(', ')}]`,
  ];
  if (m.memory) front.push(`memory: ${m.memory}`);
  if (m.told) front.push(`told: ${m.told}`);
  front.push(...(m.extra || []));

  let out = `---\n${front.join('\n')}\n---\n${escapeHeadings(m.story.trim())}\n`;
  if (m.remindsOf && m.remindsOf.trim()) {
    out += `\n${REMINDS}\n${escapeHeadings(m.remindsOf.trim())}\n`;
  }
  const notes = NOTE_FIELDS.filter((f) => (m.notes?.[f.key] || '').trim());
  if (notes.length) {
    out += `\n${NOTES}\n`;
    out += notes
      .map((f) => `### ${f.label}\n${escapeHeadings(m.notes[f.key].trim())}\n`)
      .join('\n');
  }
  return out;
}

const list = (v) => v.replace(/^\[|\]$/g, '').split(',').map((s) => s.trim()).filter(Boolean);

// Tolerant on purpose: these files get hand-edited on GitHub.
export function parse(text, id) {
  const src = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = {
    id, date: id.slice(0, 10), created: '', feelingGroups: [], feelings: [],
    story: '', remindsOf: '', notes: {}, told: '', memory: '', extra: [],
  };
  let body = src;
  const fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(src);
  if (fm) {
    body = src.slice(fm[0].length);
    for (const line of fm[1].split('\n')) {
      const kv = /^([A-Za-z_]+):\s*(.*)$/.exec(line);
      const key = kv?.[1];
      const value = kv?.[2].trim();
      if (key === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) m.date = value;
      else if (key === 'date' && value === 'unknown') m.date = '';
      else if (key === 'memory') m.memory = value;
      else if (key === 'created') m.created = value;
      else if (key === 'feeling_groups') m.feelingGroups = list(value);
      else if (key === 'feelings') m.feelings = list(value);
      else if (key === 'told') m.told = value;
      else if (line.trim()) m.extra.push(line);
    }
  }

  const sections = { story: [], reminds: [], notes: [] };
  let current = 'story';
  for (const line of body.split('\n')) {
    const t = line.trimEnd();
    if (t === REMINDS) current = 'reminds';
    else if (t === NOTES) current = 'notes';
    else sections[current].push(line);
  }
  m.story = unescapeHeadings(sections.story.join('\n').trim());
  m.remindsOf = unescapeHeadings(sections.reminds.join('\n').trim());

  let field = null;
  const buffers = {};
  for (const line of sections.notes) {
    const head = /^### (.+?)\s*$/.exec(line);
    const known = head && NOTE_FIELDS.find((f) => f.label === head[1]);
    if (known) { field = known.key; buffers[field] = []; }
    else if (field) buffers[field].push(line);
  }
  for (const [key, lines] of Object.entries(buffers)) {
    const value = unescapeHeadings(lines.join('\n').trim());
    if (value) m.notes[key] = value;
  }
  return m;
}
