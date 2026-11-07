import { defineQuiz, javaFiles } from '../../kit';

export const completablefutureExceptionally = defineQuiz({
  id: 'quiz.completablefuture-exceptionally',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'It throws CompletionException',
    'EUR fallback (pricing down)',
    'fallback (pricing down)',
    'EUR 10.00',
  ],
  answer: 'fallback (pricing down)',
  explanation:
    'The failure skips thenApply and reaches exceptionally, which receives a CompletionException wrapping the original exception (hence getCause()).',
  trace: 'trace.json',
});
