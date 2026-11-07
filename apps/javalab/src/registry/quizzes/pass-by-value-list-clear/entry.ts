import { defineQuiz, javaFiles } from '../../kit';

export const passByValueListClear = defineQuiz({
  id: 'quiz.pass-by-value-list-clear',
  kind: 'predict-output',
  lesson: 'lesson.core.pass-by-value',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['0 []', '2 [tea, milk]', '0 [fresh]', '1 [fresh]'],
  answer: '0 []',
  explanation:
    "clear() runs on the caller's list through the copied reference. The new list is only seen by the method's own parameter.",
  trace: 'trace.json',
});
