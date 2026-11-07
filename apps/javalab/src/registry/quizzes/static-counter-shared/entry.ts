import { defineQuiz, javaFiles } from '../../kit';

export const staticCounterShared = defineQuiz({
  id: 'quiz.static-counter-shared',
  kind: 'predict-output',
  lesson: 'lesson.core.static-vs-instance',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['1 3 3', '1 1 1', '1 3 1', '3 3 3'],
  answer: '1 3 3',
  explanation:
    'issued is one variable shared by the class; number is per object, copied from issued at construction time.',
  trace: 'trace.json',
});
