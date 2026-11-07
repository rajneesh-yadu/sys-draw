import { defineQuiz, javaFiles } from '../../kit';

export const finallyOverridesReturn = defineQuiz({
  id: 'quiz.finally-overrides-return',
  kind: 'predict-output',
  lesson: 'lesson.core.exceptions-finally',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['It does not compile', '1\n2', '1', '2'],
  answer: '2',
  explanation:
    "finally always runs; a return inside it replaces the try's return value (and would even swallow an exception). That is why returning from finally is a well-known bug.",
  trace: 'trace.json',
});
