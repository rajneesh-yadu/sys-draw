import { defineQuiz, javaFiles } from '../../kit';

export const passByValueArray = defineQuiz({
  id: 'quiz.pass-by-value-array',
  kind: 'predict-output',
  lesson: 'lesson.core.pass-by-value',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[9, 8, 3]', '[9, 2, 3]', '[1, 2, 3]', '[7, 8, 7]'],
  answer: '[9, 2, 3]',
  explanation:
    "Arrays are objects: the first write goes through the copied reference into the caller's array. After nums is pointed at a new array, writes go there instead.",
  trace: 'trace.json',
});
