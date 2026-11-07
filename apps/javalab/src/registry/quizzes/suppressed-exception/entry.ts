import { defineQuiz, javaFiles } from '../../kit';

export const suppressedException = defineQuiz({
  id: 'quiz.suppressed-exception',
  kind: 'predict-output',
  lesson: 'lesson.core.exceptions-finally',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'close failed',
    'query failed',
    'query failed\nclose failed',
    'close failed\nquery failed',
  ],
  answer: 'query failed\nclose failed',
  explanation:
    "try-with-resources keeps the body's exception as the primary one and attaches the close() exception as suppressed, instead of losing it as a plain finally would.",
  trace: 'trace.json',
});
