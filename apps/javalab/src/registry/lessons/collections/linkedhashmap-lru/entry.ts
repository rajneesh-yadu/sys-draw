import { defineLesson, javaFiles } from '../../../kit';

export const linkedhashmapLru = defineLesson({
  id: 'lesson.collections.linkedhashmap-lru',
  title: 'LinkedHashMap and an LRU cache',
  track: 'collections',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 8,
      text: 'The cache wraps a LinkedHashMap created with `accessOrder = true`. It is a HashMap whose entries are also chained in a doubly linked list (`head` … `tail`).',
    },
    {
      step: 14,
      text: '"a" is in its bucket and is also the head and tail of the linked list.',
    },
    {
      step: 26,
      text: 'Three entries, linked in the order they were added: a, b, c. The head is the least recently used entry.',
    },
    {
      step: 30,
      text: '`get("a")` in access order moved "a" to the tail: the list is now b, c, a. Reads change the order, which is exactly what LRU needs.',
    },
    {
      step: 35,
      text: 'Putting "d" made 4 entries, one over capacity. The eldest entry is the head of the list…',
    },
    {
      step: 36,
      text: '…which is "b", not "a": "a" was used recently. Removing it is O(1): unlink one node and clear one bucket slot.',
    },
    {
      step: 39,
      text: 'The cache holds c, a, d. HashMap gives O(1) lookup, the linked list gives O(1) "who is oldest": together, an O(1) LRU cache.',
    },
    {
      step: 50,
      text: 'A default LinkedHashMap keeps insertion order instead: `get("z")` did not move "z", so the keys still print z, y, x.',
    },
  ],
  predict: [
    {
      id: 'quiz.linkedhashmap-lru-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        '[c, a, d]\n[z, y, x]',
        '[b, c, d]\n[z, y, x]',
        '[c, a, d]\n[y, x, z]',
        '[a, c, d]\n[x, y, z]',
      ],
      answer: '[c, a, d]\n[z, y, x]',
      explanation:
        'get("a") made "a" recently used, so "b" was evicted. The second map is in insertion order, which get does not change.',
    },
    {
      id: 'quiz.linkedhashmap-lru-02',
      kind: 'mcq',
      prompt: 'Without `cache.get("a")`, which key would `put("d", ...)` evict?',
      options: ['a', 'b', 'c', 'd'],
      answer: 'a',
      explanation:
        'Without the read, "a" stays at the head of the list as the least recently used entry.',
    },
  ],
  interviewQs: [
    'Design an LRU cache with O(1) get and put. Which two data structures do you combine, and why?',
    'What does the third constructor argument of LinkedHashMap do? How does `removeEldestEntry` give you an LRU cache by subclassing?',
    'Is this LruCache thread-safe? How would you make it safe, and what does that cost?',
  ],
});
