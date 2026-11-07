import { defineQuiz } from '../../kit';

export const stackHeapMcq = defineQuiz({
  id: 'quiz.stack-heap-mcq',
  kind: 'mcq',
  lesson: 'lesson.core.stack-vs-heap',
  prompt: 'In `void f() { Order o = new Order(); }`, where do `o` and the Order live?',
  options: [
    "o on f's stack frame, the Order on the heap",
    'o on the heap, the Order on the stack',
    'Both on the heap',
    'Both on the stack',
  ],
  answer: "o on f's stack frame, the Order on the heap",
  explanation:
    "Local variables live in the method's frame; objects created with new live on the heap. When f returns, the frame (and o) disappears and the Order becomes unreachable. (Escape analysis may optimise this, but that is invisible to your code.)",
});
