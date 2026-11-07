import { defineQuiz, javaFiles } from '../../kit';

export const cmeSecondLastSurprise = defineQuiz({
  id: 'quiz.cme-second-last-surprise',
  kind: 'predict-output',
  lesson: 'lesson.collections.fail-fast-iterators',
  prompt: 'Same loop, but now it removes the second-to-last element. What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[ana, cy]', 'CME', '[ana]', '[ana, bob, cy]'],
  answer: '[ana, cy]',
  explanation:
    'After the removal the size is 2 and the cursor is 2, so hasNext() is false and the loop ends before next() can check modCount. cy is silently skipped. Fail-fast is best effort, not a guarantee.',
  trace: 'trace.json',
});
