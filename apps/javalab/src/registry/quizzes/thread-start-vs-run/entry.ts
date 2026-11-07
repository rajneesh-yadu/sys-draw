import { defineQuiz, javaFiles } from '../../kit';

export const threadStartVsRun = defineQuiz({
  id: 'quiz.thread-start-vs-run',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['in main\nin worker', 'in main', 'in worker\nin worker', 'in worker\nin main'],
  answer: 'in main\nin worker',
  explanation:
    'run() is a plain method call on the current thread. Only start() creates the new thread, which then calls run(). join waits for it, so the order is fixed.',
  trace: 'trace.json',
});
