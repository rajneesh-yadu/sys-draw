import { defineQuiz, javaFiles } from '../../kit';

export const virtualThreadsMany = defineQuiz({
  id: 'quiz.virtual-threads-many',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['Anything up to 10000, false', '10000 false', '10000 true', 'It runs out of memory'],
  answer: '10000 false',
  explanation:
    'Virtual threads are cheap, so 10,000 sleeping tasks are fine. Closing the executor (try-with-resources) waits for every task. main itself runs on a platform thread.',
});
