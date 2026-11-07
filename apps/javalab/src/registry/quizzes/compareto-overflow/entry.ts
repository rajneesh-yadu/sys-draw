import { defineQuiz, javaFiles } from '../../kit';

export const comparetoOverflow = defineQuiz({
  id: 'quiz.compareto-overflow',
  kind: 'spot-the-bug',
  lesson: 'lesson.collections.comparable-vs-comparator',
  prompt: 'This comparator sometimes sorts wrongly. Why?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'sort needs a stable comparator',
    'Comparators must return only -1, 0 or 1',
    'a - b overflows for far-apart values, giving the wrong sign',
    'Integer cannot be compared with a lambda',
  ],
  answer: 'a - b overflows for far-apart values, giving the wrong sign',
  explanation:
    'MAX_VALUE - (-10) wraps to a negative number, so MAX_VALUE sorts before -10. Use Integer.compare(a, b) or Comparator.naturalOrder().',
  trace: 'trace.json',
});
