import { defineQuiz, javaFiles } from '../../kit';

export const initStaticOrderFields = defineQuiz({
  id: 'quiz.init-static-order-fields',
  kind: 'predict-output',
  lesson: 'lesson.core.initialization-order',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['11 10 11', '1 10 11', '1 10 1', '0 10 11'],
  answer: '1 10 11',
  explanation:
    'Static initialisers run in source order. When a is set, b still has its default 0, so a = 1. By the time c is set, b is 10.',
  trace: 'trace.json',
});
