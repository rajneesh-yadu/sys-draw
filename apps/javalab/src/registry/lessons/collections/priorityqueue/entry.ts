import { defineLesson, javaFiles } from '../../../kit';

export const priorityqueue = defineLesson({
  id: 'lesson.collections.priorityqueue',
  title: 'PriorityQueue: a binary heap in an array',
  track: 'collections',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 1,
      text: 'A PriorityQueue is a binary min-heap stored in an array (11 slots to start). The children of index i are at 2i + 1 and 2i + 2.',
    },
    { step: 4, text: 'Severity 5 is the only ticket, so it sits at the root, index 0.' },
    {
      step: 6,
      text: '3 was added at index 1, found its parent 5 bigger and swapped up ("sift up"): 3 is the root now.',
    },
    {
      step: 10,
      text: '1 sifted up two levels to the root. Each offer is O(log n): at most one swap per level.',
    },
    {
      step: 14,
      text: 'All six tickets: every parent is ≤ its children, but the array [1, 3, 2, 5, 9, 8] is not sorted. Only the root is guaranteed to be the smallest.',
    },
    {
      step: 16,
      text: "That is why printing a PriorityQueue shows the heap's array order, not priority order: a common interview trap.",
    },
    {
      step: 19,
      text: '`poll()` removed the root (1), moved the last element to the root and sifted it down. The next smallest, 2, is at the root now.',
    },
    {
      step: 30,
      text: 'Polling until empty returned the tickets in ascending order: that is heap sort, O(n log n).',
    },
    {
      step: 36,
      text: 'With `Comparator.reverseOrder()` the same structure is a max-heap: `peek()` is O(1) and returns 8.',
    },
  ],
  predict: [
    {
      id: 'quiz.priorityqueue-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        '[1, 3, 2, 5, 9, 8]\n1 2 3 5 8 9\n8',
        '[1, 2, 3, 5, 8, 9]\n1 2 3 5 8 9\n8',
        '[1, 3, 2, 5, 9, 8]\n1 3 2 5 9 8\n3',
        '[5, 3, 8, 1, 9, 2]\n1 2 3 5 8 9\n8',
      ],
      answer: '[1, 3, 2, 5, 9, 8]\n1 2 3 5 8 9\n8',
      explanation:
        'toString shows the heap array; poll always returns the current minimum, so the polls come out sorted; the reversed comparator makes peek the maximum.',
    },
    {
      id: 'quiz.priorityqueue-02',
      kind: 'mcq',
      prompt: 'What is the cost of finding the k largest of n numbers with a min-heap of size k?',
      options: ['O(n)', 'O(n log k)', 'O(k log n)', 'O(n²)'],
      answer: 'O(n log k)',
      explanation:
        'Each of the n numbers is offered to a heap of at most k items (log k), and the smallest is polled when the heap grows past k.',
    },
  ],
  interviewQs: [
    'How is a PriorityQueue laid out in memory, and what do offer, poll and peek cost?',
    'Find the top-k most frequent words in a stream: which heap, and why a min-heap for "largest"?',
    'Why is iterating a PriorityQueue not in priority order, and how do you get sorted output?',
  ],
});
