import { defineQuiz, javaFiles } from '../../kit';

export const initFieldVsConstructor = defineQuiz({
  id: 'quiz.init-field-vs-constructor',
  kind: 'predict-output',
  lesson: 'lesson.core.initialization-order',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['NEW 0\nOPEN 3', 'NEW 3\nOPEN 3', 'null 0\nOPEN 3', 'OPEN 0\nOPEN 3'],
  answer: 'NEW 0\nOPEN 3',
  explanation:
    'this() runs Order() first, and field initialisers have already run by the time its body starts: "NEW", with items still 0. Then Order(int) sets items.',
  trace: 'trace.json',
});
