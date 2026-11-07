import { defineQuiz, javaFiles } from '../../kit';

export const passByValueReassign = defineQuiz({
  id: 'quiz.pass-by-value-reassign',
  kind: 'predict-output',
  lesson: 'lesson.core.pass-by-value',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['30 2', '10 2', '30 40', '1 2'],
  answer: '10 2',
  explanation:
    "Java passes copies: a copy of the reference and a copy of the int. Through the copied reference the method changes the caller's Box (10); reassigning the copy to a new Box, and changing n, do not reach the caller.",
  trace: 'trace.json',
});
