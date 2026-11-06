import { defineLesson, javaFiles } from '../../../kit';

export const arraylistVsLinkedlist = defineLesson({
  id: 'lesson.collections.arraylist-vs-linkedlist',
  title: 'ArrayList vs LinkedList',
  track: 'collections',
  level: 1,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 1,
      text: '`new ArrayList<>()` has no real array yet: `elementData` is a shared empty array, capacity 0. Memory is only spent on the first add.',
    },
    {
      step: 3,
      text: 'The first add allocates a backing array of 10 slots. size is 1, capacity is 10: the other 9 slots are reserved but empty.',
    },
    {
      step: 21,
      text: 'Ten adds later the array is full: size 10, capacity 10. Each add so far just wrote into the next free slot, O(1).',
    },
    {
      step: 23,
      text: 'The 11th add does not fit, so ArrayList allocates a new array 1.5× bigger (15) and copies the 10 references across. The old array is garbage. Because growth is rare, add stays O(1) amortised.',
    },
    {
      step: 25,
      text: 'A LinkedList has no array at all. Each element will live in its own Node object with `prev` and `next` links.',
    },
    {
      step: 29,
      text: '`addFirst(0)` only relinked the head node: O(1), nothing moved. That is what LinkedList is good at.',
    },
    {
      step: 30,
      text: "`array.add(0, 0)` had to shift all 11 elements one slot to the right to make room at index 0: O(n). Inserting at the front is ArrayList's weak spot.",
    },
    {
      step: 32,
      text: '`array.get(5)` is index arithmetic on the array, O(1). `linked.get(2)` walks node by node from the nearer end, O(n), and every node is a separate object the CPU cache cannot prefetch.',
    },
  ],
  predict: [
    {
      id: 'quiz.arraylist-vs-linkedlist-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        '12 [0, 1, 2, 3]\n5 2',
        '12 [0, 1, 2, 3]\n6 3',
        '11 [1, 2, 3, 0]\n5 2',
        '12 [1, 2, 3, 0]\n4 1',
      ],
      answer: '12 [0, 1, 2, 3]\n5 2',
      explanation:
        'array holds 0..11 after inserting 0 at the front (12 elements, get(5) is 5); addFirst puts 0 before 1, 2, 3, so linked.get(2) is 2.',
    },
    {
      id: 'quiz.arraylist-vs-linkedlist-02',
      kind: 'mcq',
      prompt: 'What is the capacity of `array` after the loop adds its 11th element?',
      options: ['11', '15', '16', '20'],
      answer: '15',
      explanation:
        'The first add allocates 10 slots; when the 11th does not fit, ArrayList grows by half (10 + 10/2 = 15) and copies the elements.',
    },
  ],
  interviewQs: [
    'When would you actually choose LinkedList over ArrayList? Why is ArrayList usually faster even for some inserts?',
    'Explain why ArrayList.add is O(1) amortised although growing the array is O(n).',
    'What does `new ArrayList<>(1000)` change, and when is `trimToSize()` useful?',
  ],
});
