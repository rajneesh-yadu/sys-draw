import { defineQuiz, javaFiles } from '../../kit';

export const fieldHiding = defineQuiz({
  id: 'quiz.field-hiding',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['base base', 'base sub', 'sub base', 'sub sub'],
  answer: 'base sub',
  explanation:
    "Fields are not polymorphic: b.name uses the declared type Base, so it reads Base's field. getName() is dispatched to Sub, which reads its own field. Hiding fields like this is confusing; avoid it.",
  trace: 'trace.json',
});
