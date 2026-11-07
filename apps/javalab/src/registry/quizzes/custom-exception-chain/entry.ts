import { defineQuiz, javaFiles } from '../../kit';

export const customExceptionChain = defineQuiz({
  id: 'quiz.custom-exception-chain',
  kind: 'predict-output',
  lesson: 'lesson.core.checked-vs-unchecked',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'charge failed',
    'card expired <- charge failed',
    'charge failed <- card expired',
    'card expired',
  ],
  answer: 'charge failed <- card expired',
  explanation:
    'Wrapping keeps the original exception as the cause, so the low-level reason is still there in logs and stack traces ("Caused by: ...").',
  trace: 'trace.json',
});
