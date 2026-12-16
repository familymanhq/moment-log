// Pure builders for the downloadable files.

import { serialize } from './format.js';

export function allAsMarkdown(moments) {
  return [...moments]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((m) => `<!-- ${m.id} -->\n${serialize(m)}`)
    .join('\n');
}

export const allAsJson = (moments) =>
  JSON.stringify(moments.map(({ pending, extra, ...m }) => m), null, 2);
