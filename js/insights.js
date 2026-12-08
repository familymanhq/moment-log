// Everything the app can notice about your moments, with plain counting. No AI.

import { localDate, toDate, shiftDays } from './format.js';

export const daysBefore = (iso, days) => shiftDays(iso, -days);

export function monthsBefore(iso, months) {
  const d = toDate(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() - months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return localDate(d);
}

const STOP = new Set(`a about after again all almost also am an and another any are around as at away back be because been
before being between both but by came can cannot come could did didn do does doing done don down each even ever every
few first for found four from get gets getting go goes going got had has have having he her here hers him his how
i if in into is isn it its itself just keep kept know knew last later like little long look looked made make makes
many me mine more most much must my myself never new next no nobody not nothing now of off old on once one only or
other our out over own part put really said same saw say says see seen she should since so some someone something
still such take than that the their them then there these they thing things think this those though thought three
through time to today told too took two under until up upon us very wait waited want wanted was wasn way we well
went were what when where whether which while who whole why will with without would yes yet you your yours i'm i've
anything everything everyone anyone someone somebody maybe thing today tonight tomorrow yesterday i'd i'll it's that's he's she's we're they're don't didn't can't couldn't wasn't isn't wouldn't`.split(/\s+/));

export function keywords(text) {
  return (text.toLowerCase().replace(/’/g, "'").match(/[\p{L}][\p{L}']*/gu) || [])
    .map((w) => w.replace(/'s$|'$/g, ''))
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

// How many moments mention each name, all time and in the last 30 days.
export function nameCounts(moments, names, today) {
  const start = daysBefore(today, 29);
  return names.map((name) => {
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^\\p{L}])${safe}(?!\\p{L})`, 'iu');
    const hits = moments.filter((m) => re.test(`${m.story} ${m.remindsOf}`));
    return { name, count: hits.length, recent: hits.filter((m) => m.date >= start && m.date <= today).length };
  });
}

// Moments that share unusual words or feelings with this one.
export function related(moment, moments, limit = 3) {
  const wordSets = new Map(moments.map((m) => [m.id, new Set(keywords(`${m.story} ${m.remindsOf}`))]));
  const seenIn = new Map();
  for (const set of wordSets.values()) for (const w of set) seenIn.set(w, (seenIn.get(w) || 0) + 1);
  const mine = new Set(keywords(`${moment.story} ${moment.remindsOf}`));

  return moments
    .filter((m) => m.id !== moment.id)
    .map((m) => {
      const shared = [...(wordSets.get(m.id) || [])].filter((w) => mine.has(w));
      const feelings = m.feelings.filter((f) => moment.feelings.includes(f));
      const score = shared.reduce((s, w) => s + Math.log(1 + moments.length / seenIn.get(w)), 0) + feelings.length * 1.2;
      const why = [...shared.sort((a, b) => seenIn.get(a) - seenIn.get(b)).slice(0, 2), ...feelings.slice(0, 1)];
      return { moment: m, score, why: [...new Set(why)] };
    })
    .filter((r) => r.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function stats(moments, today) {
  const days = new Set(moments.map((m) => m.date));
  const start = daysBefore(today, 29);
  const recent = moments.filter((m) => m.date >= start && m.date <= today);

  let streak = 0;
  let cursor = days.has(today) ? today : daysBefore(today, 1);
  while (days.has(cursor)) { streak++; cursor = daysBefore(cursor, 1); }

  return {
    total: moments.length,
    daysIn30: new Set(recent.map((m) => m.date)).size,
    streak,
  };
}

// The PRD's 30-day test. It starts on the day the first moment was saved.
// Back-dated moments count toward the day they happened, if that day is in the window.
export function trial(moments, today) {
  if (!moments.length) return null;
  const start = moments
    .map((m) => (/^\d{4}-\d{2}-\d{2}/.test(m.created) ? m.created.slice(0, 10) : m.date))
    .reduce((a, b) => (a < b ? a : b));
  const day = Math.round((toDate(today) - toDate(start)) / 86_400_000) + 1;
  const daysIn = (n) => new Set(moments
    .filter((m) => m.date >= start && m.date <= shiftDays(start, n - 1) && m.date <= today)
    .map((m) => m.date)).size;
  return {
    start,
    day,
    done: day > 30,
    days: daysIn(30),
    days14: daysIn(14),
  };
}

// Weeks of days, oldest first, each week starting Sunday, ending with this week.
export function calendar(moments, today, weeks = 16) {
  const counts = new Map();
  for (const m of moments) counts.set(m.date, (counts.get(m.date) || 0) + 1);
  const start = daysBefore(today, toDate(today).getDay() + (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = daysBefore(start, -(w * 7 + d));
      return { date, count: counts.get(date) || 0, future: date > today };
    }));
}
