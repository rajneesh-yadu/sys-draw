import { defineQuiz, javaFiles } from '../../kit';

export const tryWithResourcesOrder = defineQuiz({
  id: 'quiz.try-with-resources-order',
  kind: 'predict-output',
  lesson: 'lesson.core.exceptions-finally',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'open a\nopen b\nbody\nclose a\nclose b',
    'open a\nbody\nclose a\nopen b\nclose b',
    'body\nopen a\nopen b\nclose b\nclose a',
    'open a\nopen b\nbody\nclose b\nclose a',
  ],
  answer: 'open a\nopen b\nbody\nclose b\nclose a',
  explanation:
    'Resources open in declaration order and close in reverse, like nested try/finally blocks, even if the body throws.',
  trace: 'trace.json',
});
