import { defineLesson, javaFiles } from '../../../kit';

export const stackVsHeap = defineLesson({
  id: 'lesson.core.stack-vs-heap',
  title: 'Stack vs heap',
  track: 'core',
  level: 1,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: "Each thread has a stack of frames, one per running method. Right now only main's frame is on it.",
    },
    {
      step: 1,
      text: 'Calling makeOrder pushes a new frame for its parameters `item` and `qty`. The String "tea" is an object, so it lives on the heap and `item` points at it.',
    },
    {
      step: 3,
      text: "`total` is a primitive local: the number 6 sits directly in makeOrder's frame.",
    },
    {
      step: 11,
      text: '`draft` points at an Order on the heap. Frames hold references; objects are never inside a frame.',
    },
    { step: 19, text: 'A second Order, referenced by the local `order`.' },
    {
      step: 22,
      text: 'makeOrder returned and its frame is gone, with `item`, `qty`, `total` and `draft`. The returned Order lives on because main now refers to it. Nothing refers to the draft Order any more, so it is collectable (greyed out).',
    },
    { step: 23, text: 'Prints tea 6.' },
  ],
  predict: [
    {
      id: 'quiz.stack-vs-heap-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: ['tea 6', 'draft 0', 'tea 2', 'tea 0'],
      answer: 'tea 6',
      explanation:
        'makeOrder returns the second Order (item "tea", total 2 * 3). Its frame disappears, but the object it returned does not.',
    },
    {
      id: 'quiz.stack-vs-heap-02',
      kind: 'mcq',
      prompt: 'After makeOrder returns, which of these still exists?',
      options: [
        'The local variable total',
        "The Order referenced by main's order",
        'The draft Order, still reachable',
        "makeOrder's stack frame",
      ],
      answer: "The Order referenced by main's order",
      explanation:
        'Locals and frames vanish on return. Heap objects stay as long as something reachable points at them; the draft Order is unreachable and can be collected.',
    },
  ],
  interviewQs: [
    'What is stored on the stack and what on the heap? Where do local primitives, local references and object fields live?',
    'What causes a StackOverflowError and what causes an OutOfMemoryError: Java heap space?',
    'Why is the stack thread-safe by nature while the heap needs synchronisation?',
  ],
});
