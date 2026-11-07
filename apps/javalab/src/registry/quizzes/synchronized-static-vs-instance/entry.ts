import { defineQuiz, javaFiles } from '../../kit';

export const synchronizedStaticVsInstance = defineQuiz({
  id: 'quiz.synchronized-static-vs-instance',
  kind: 'mcq',
  topic: 'concurrency',
  prompt: 'In this class, which lock does each method take?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'resetAll locks nothing because it is static',
    'resetAll locks Stats.class; record locks the Stats object it is called on',
    'Both lock Stats.class',
    'Both lock the calling thread',
  ],
  answer: 'resetAll locks Stats.class; record locks the Stats object it is called on',
  explanation:
    'A static synchronized method uses the Class object as its monitor, an instance one uses this. They are different locks, so the two methods do not exclude each other.',
  trace: 'trace.json',
});
