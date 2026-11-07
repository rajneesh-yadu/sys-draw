import { defineQuiz, javaFiles } from '../../kit';

export const threadStartTwice = defineQuiz({
  id: 'quiz.thread-start-twice',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'RUNNABLE\ncannot restart',
    'TERMINATED\ncannot restart',
    'NEW\ncannot restart',
    'TERMINATED',
  ],
  answer: 'TERMINATED\ncannot restart',
  explanation:
    'After join the thread is TERMINATED. A Thread object can be started only once; to run the task again, create a new thread or use an executor.',
  trace: 'trace.json',
});
