import { defineQuiz, javaFiles } from '../../kit';

export const completablefutureChain = defineQuiz({
  id: 'quiz.completablefuture-chain',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['total 80', 'total 40', 'total 42', 'total 22'],
  answer: 'total 42',
  explanation:
    "20 is doubled to 40, then combined with the other future's 2 by Integer::sum. join waits for the whole pipeline.",
  trace: 'trace.json',
});
