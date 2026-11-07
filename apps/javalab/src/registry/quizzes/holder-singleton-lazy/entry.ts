import { defineQuiz, javaFiles } from '../../kit';

export const holderSingletonLazy = defineQuiz({
  id: 'quiz.holder-singleton-lazy',
  kind: 'predict-output',
  topic: 'jvm',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'hello\nRegistry created\ntrue',
    'Registry created\nhello\ntrue',
    'hello\nRegistry created\nRegistry created\nfalse',
    'hello\ntrue',
  ],
  answer: 'hello\nRegistry created\ntrue',
  explanation:
    'The holder idiom: Holder is initialised only on the first get(), and class initialisation is thread-safe, so the singleton is lazy and created exactly once without locks.',
  trace: 'trace.json',
});
