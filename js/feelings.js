// Order matters: it is the 2x2 grid, high energy on top and pleasant on the right.
export const GROUPS = [
  { key: 'high-unpleasant', color: 'red', label: 'High energy, unpleasant',
    words: ['angry', 'frustrated', 'anxious', 'stressed', 'overwhelmed', 'scared', 'embarrassed', 'shocked'] },
  { key: 'high-pleasant', color: 'yellow', label: 'High energy, pleasant',
    words: ['proud', 'excited', 'joyful', 'amazed', 'curious', 'determined', 'playful', 'hopeful'] },
  { key: 'low-unpleasant', color: 'blue', label: 'Low energy, unpleasant',
    words: ['sad', 'disappointed', 'lonely', 'guilty', 'ashamed', 'vulnerable', 'nostalgic', 'tired'] },
  { key: 'low-pleasant', color: 'green', label: 'Low energy, pleasant',
    words: ['grateful', 'content', 'peaceful', 'relieved', 'loved', 'connected', 'appreciated', 'compassionate'] },
];

export const groupByKey = (key) => GROUPS.find((g) => g.key === key);
export const groupOfWord = (word) => GROUPS.find((g) => g.words.includes(word));
