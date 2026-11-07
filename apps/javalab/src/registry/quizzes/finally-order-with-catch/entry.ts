import { defineQuiz, javaFiles } from '../../kit';

export const finallyOrderWithCatch = defineQuiz({
  id: 'quiz.finally-order-with-catch',
  kind: 'predict-output',
  lesson: 'lesson.core.exceptions-finally',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'try\nparsed\nfinally\nafter',
    'try\ncatch\nfinally\nafter',
    'try\ncatch\nafter\nfinally',
    'try\nfinally\ncatch\nafter',
  ],
  answer: 'try\ncatch\nfinally\nafter',
  explanation:
    'parseInt throws, so "parsed" is skipped. The matching catch runs, then finally, then execution continues after the statement.',
  trace: 'trace.json',
});
