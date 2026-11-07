import { defineQuiz, javaFiles } from '../../kit';

export const staticNullReference = defineQuiz({
  id: 'quiz.static-null-reference',
  kind: 'predict-output',
  lesson: 'lesson.core.static-vs-instance',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['It throws NullPointerException', 'prod', 'null', 'It does not compile'],
  answer: 'prod',
  explanation:
    "A static method call through a variable only uses the variable's declared type; the null value is never dereferenced. Compilers warn about it: write Config.env().",
  trace: 'trace.json',
});
