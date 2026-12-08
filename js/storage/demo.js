// Sample mode: a pretend backend plus made-up moments. Nothing leaves the device.

import { localDate, localTimestamp, makeId, pathFor, serialize } from '../format.js';

export function createDemoBackend({ kv }) {
  const KEY = 'ml.demo.remote';
  const load = () => JSON.parse(kv.getItem(KEY) || 'null');
  const save = (files) => kv.setItem(KEY, JSON.stringify(files));
  let counter = Date.now();
  const files = () => {
    let f = load();
    if (!f) { f = seed(); save(f); }
    return f;
  };

  return {
    async check() {},
    async list() {
      return { files: Object.entries(files()).map(([path, v]) => ({ path, sha: v.sha })), complete: true };
    },
    async read({ path }) { return files()[path].text; },
    async current(path) { return files()[path] || null; },
    async write(path, text) {
      const f = files();
      const sha = `demo-${++counter}`;
      f[path] = { sha, text };
      save(f);
      return { sha };
    },
    async remove(path) {
      const f = files();
      delete f[path];
      save(f);
    },
  };
}

// [days ago, groups, words, story, reminds of]
const SAMPLES = [
  [1, ['low-pleasant'], ['grateful', 'connected'],
    'Sitting on the back step after dinner, Maya handed me half an orange without being asked and went back to digging. I held it for a long time before eating it.',
    'My grandfather peeling fruit for me with a pocket knife and never saying anything about it.'],
  [2, ['high-unpleasant'], ['frustrated', 'embarrassed'],
    'I snapped at the pharmacy line, then realized the man ahead of me was counting coins for his prescription. I could feel my ears get hot.'],
  [3, ['high-pleasant'], ['proud', 'amazed'],
    'Maya rode the whole length of the parking lot without looking back to check if I was holding the seat. I had let go twenty feet earlier.',
    'Learning to swim, and finding out my dad had stepped away.'],
  [5, ['low-unpleasant'], ['nostalgic'],
    'Found an old voicemail while cleaning out my phone. It was nothing, just a reminder to bring ice. I played it three times in the car.'],
  [6, ['high-pleasant'], ['playful', 'joyful'],
    'The power went out and we ate ice cream out of the carton by flashlight because, as I announced very seriously, it was an emergency.'],
  [8, [], [],
    'A client said, halfway through a call, that they had not told anyone else this. Then they waited to see what my face would do.'],
  [9, ['low-pleasant'], ['relieved'],
    'The test results came in while I was holding a bag of onions in the grocery store. I stood by the onions and breathed.'],
  [12, ['high-unpleasant', 'low-unpleasant'], ['anxious', 'guilty'],
    'I said I would be at the recital by six. I walked in at six twenty and watched Theo search the back row and then find me.'],
  [15, ['high-pleasant'], ['curious'],
    'A neighbor I have waved at for four years turns out to restore pipe organs. There is one in pieces in their garage.'],
  [21, ['low-unpleasant'], ['lonely'],
    'Ate lunch alone in the car with the engine off so nobody would ask me anything. It was quiet and then it was too quiet.'],
  [30, ['low-pleasant'], ['loved', 'content'],
    'Came home to find my coffee mug already out for tomorrow morning, with the spoon in it.'],
  [31, ['high-pleasant'], ['determined'],
    'Ran the last hill instead of walking it. Nobody saw. I raised both arms anyway.'],
  [44, ['high-unpleasant'], ['scared', 'shocked'],
    'Looked up in the hardware store and could not see Theo. Eleven seconds. I counted them afterward because they felt like an hour.',
    'Getting lost at the county fair and deciding I would simply live there now.'],
  [58, ['low-pleasant'], ['peaceful'],
    'First cold morning. I stood in the driveway in socks watching my breath and forgot what I came out for.'],
  [92, ['high-pleasant'], ['hopeful'],
    'Sent the first invoice for my own work. Checked the sent folder to make sure it had really gone.'],
  [365, ['low-unpleasant', 'low-pleasant'], ['sad', 'grateful'],
    'Last dinner in the old kitchen. We sat on the floor with takeout and everyone told one thing that happened in that room.'],
];

export function seed(today = new Date()) {
  const files = {};
  SAMPLES.forEach(([ago, feelingGroups, feelings, story, remindsOf = ''], i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago, 18, 10 + i, 0);
    const id = makeId(d, () => (i + 1) / 100);
    const text = serialize({
      id, date: localDate(d), created: localTimestamp(d), feelingGroups, feelings,
      story, remindsOf, notes: {}, told: '', extra: [],
    });
    files[pathFor(id)] = { sha: `seed-${i}`, text };
  });
  return files;
}
