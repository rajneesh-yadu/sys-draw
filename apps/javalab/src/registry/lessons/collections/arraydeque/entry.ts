import { defineLesson, javaFiles } from '../../../kit';

export const arraydeque = defineLesson({
  id: 'lesson.collections.arraydeque',
  title: 'ArrayDeque: a ring buffer for stacks and queues',
  track: 'collections',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 1,
      text: 'An ArrayDeque is an array used as a ring with two indexes, `head` and `tail`. The default has 17 slots: one always stays empty so that head == tail means "empty".',
    },
    {
      step: 2,
      text: '`push` is `addFirst`: head moved backwards and wrapped around to the last slot (16). "home" sits at the end of the array, and nothing was shifted.',
    },
    {
      step: 4,
      text: 'Three pushes: head is at 14 and the stack grows leftwards around the ring. This is why ArrayDeque beats the old synchronized Stack class.',
    },
    { step: 5, text: '`pop` took the element at head ("product") and moved head forward: O(1).' },
    {
      step: 6,
      text: 'The second deque is used as a FIFO queue. Asking for 4 elements gives an array of 5 slots.',
    },
    { step: 15, text: '`offer` writes at tail: 1, 2, 3, 4 in slots 0–3, tail is 4.' },
    {
      step: 17,
      text: 'Two `poll`s moved head to 2. Slots 0 and 1 are free again, and nothing was copied: unlike `ArrayList.remove(0)`.',
    },
    {
      step: 18,
      text: '`offer(5)` used the last slot and tail wrapped around to 0. That wrap-around is the "ring" in ring buffer.',
    },
    {
      step: 19,
      text: '6 went into slot 0: physically before 3, logically after it. Four elements in five slots: full.',
    },
    {
      step: 20,
      text: '`offer(7)` filled the last free slot, so the deque grew to 12 slots and kept the logical order 3, 4, 5, 6, 7.',
    },
    {
      step: 22,
      text: 'Iteration starts at head and wraps, so the queue prints in FIFO order even though the array layout is split.',
    },
  ],
  predict: [
    {
      id: 'quiz.arraydeque-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'product search\n[3, 4, 5, 6, 7]',
        'home search\n[3, 4, 5, 6, 7]',
        'product search\n[1, 2, 3, 4, 5, 6, 7]',
        'product home\n[6, 7, 3, 4, 5]',
      ],
      answer: 'product search\n[3, 4, 5, 6, 7]',
      explanation:
        'push/pop are LIFO, so pop returns the last page and peek shows the one before it. The queue lost 1 and 2 to poll and prints from head.',
    },
    {
      id: 'quiz.arraydeque-02',
      kind: 'mcq',
      prompt: 'What is the time complexity of `poll()` on an ArrayDeque of n elements?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(1) amortised only'],
      answer: 'O(1)',
      explanation: 'poll reads the slot at head, clears it and advances head; no elements move.',
    },
  ],
  interviewQs: [
    'Why is ArrayDeque preferred over Stack and LinkedList for stacks and queues?',
    'Implement a fixed-size circular buffer. How do you tell "full" from "empty"?',
    'Why does ArrayDeque reject null elements?',
  ],
});
