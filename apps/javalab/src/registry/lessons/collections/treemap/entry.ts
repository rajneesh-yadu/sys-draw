import { defineLesson, javaFiles } from '../../../kit';

export const treemap = defineLesson({
  id: 'lesson.collections.treemap',
  title: 'TreeMap: a red-black tree of sorted keys',
  track: 'collections',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 1,
      text: "A TreeMap keeps keys sorted in a red-black tree. With no Comparator it uses the keys' natural order (`Integer.compareTo`). Here: meeting-room slots by start time.",
    },
    { step: 4, text: 'The first key, 900, becomes the black root.' },
    { step: 6, text: '1300 is bigger, so it goes to the right of 900 as a red node.' },
    {
      step: 8,
      text: '1000 belongs between them (900 → right → 1300 → left), which made two reds in a row. The tree rotated: 1000 is the root now, with 900 and 1300 below it.',
    },
    {
      step: 10,
      text: 'Adding 1500 recoloured instead of rotating. The rules (no red-red, same number of black nodes on every path) keep the height near log₂ n.',
    },
    {
      step: 16,
      text: 'Seven slots, still a shallow tree: put, get and remove are O(log n), never O(n) like a degenerate binary tree.',
    },
    {
      step: 17,
      text: '`firstKey()` and `lastKey()` follow the left and right edges: the earliest and latest slot.',
    },
    {
      step: 18,
      text: '`floorKey(1250)` is the greatest key ≤ 1250 (1200) and `ceilingKey(1250)` the smallest ≥ 1250 (1300). A HashMap cannot answer these.',
    },
    {
      step: 19,
      text: '`headMap(1100)` is a live view of the keys strictly below 1100: 900 and 1000.',
    },
  ],
  predict: [
    {
      id: 'quiz.treemap-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        '900 1500\n1200 1300\n[900, 1000]',
        '900 1400\n1200 1300\n[900, 1000, 1100]',
        '900 1500\n1300 1200\n[900, 1000]',
        '900 1500\n1200 1300\n[900, 1000, 1100]',
      ],
      answer: '900 1500\n1200 1300\n[900, 1000]',
      explanation:
        'Keys come back sorted whatever the insert order. floor is ≤, ceiling is ≥, and headMap excludes its bound.',
    },
    {
      id: 'quiz.treemap-02',
      kind: 'mcq',
      prompt: 'Which key is the root of the tree after 900, 1300 and 1000 are inserted?',
      options: ['900', '1000', '1300', 'It depends on hashCode'],
      answer: '1000',
      explanation:
        'Inserting 1000 under the red 1300 breaks the red-red rule; a double rotation makes the middle key, 1000, the black root.',
    },
  ],
  interviewQs: [
    'HashMap vs TreeMap vs LinkedHashMap: ordering, complexity and when to pick each.',
    "Why must a TreeMap's Comparator be consistent with equals? What breaks if it is not?",
    'How would you find the next free meeting slot after a given time efficiently?',
  ],
});
