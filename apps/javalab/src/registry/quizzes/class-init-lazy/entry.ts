import { defineQuiz, javaFiles } from '../../kit';

export const classInitLazy = defineQuiz({
  id: 'quiz.class-init-lazy',
  kind: 'predict-output',
  topic: 'jvm',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'start 7\nHeavy initialised\narray 3\ncounter 0',
    'Heavy initialised\nstart 7\narray 3\ncounter 0',
    'start 7\narray 3\nHeavy initialised\ncounter 0',
    'start 7\narray 3\ncounter 0',
  ],
  answer: 'start 7\narray 3\nHeavy initialised\ncounter 0',
  explanation:
    'A static final compile-time constant is inlined, so reading it does not initialise Heavy; neither does creating an array of Heavy. Reading the non-constant static field does.',
  trace: 'trace.json',
});
