import { defineQuiz, javaFiles } from '../../kit';

export const atomicCounter = defineQuiz({
  id: 'quiz.atomic-counter',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['25', '100', 'Anything up to 100', '4'],
  answer: '100',
  explanation:
    'incrementAndGet is one atomic compare-and-set loop, so no update is lost. shutdown plus awaitTermination waits for every task before reading.',
  trace: 'trace.json',
});
