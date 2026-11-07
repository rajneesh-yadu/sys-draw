import { defineQuiz, javaFiles } from '../../kit';

export const stackOverflowCatch = defineQuiz({
  id: 'quiz.stack-overflow-catch',
  kind: 'predict-output',
  lesson: 'lesson.core.stack-vs-heap',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'It never ends',
    'overflow after many calls: false',
    'Nothing: the JVM crashes',
    'overflow after many calls: true',
  ],
  answer: 'overflow after many calls: true',
  explanation:
    "Every call pushes a frame until the thread's stack is full; then the JVM throws StackOverflowError, an Error that can be caught. Thousands of frames fit before that.",
});
