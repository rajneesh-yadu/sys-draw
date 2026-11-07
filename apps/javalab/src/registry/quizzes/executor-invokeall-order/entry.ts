import { defineQuiz, javaFiles } from '../../kit';

export const executorInvokeallOrder = defineQuiz({
  id: 'quiz.executor-invokeall-order',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['mid fast slow', 'The order varies between runs', 'fast mid slow', 'slow fast mid'],
  answer: 'slow fast mid',
  explanation:
    'invokeAll waits for all tasks and returns their futures in the same order as the task list, whatever order they finished in.',
  trace: 'trace.json',
});
