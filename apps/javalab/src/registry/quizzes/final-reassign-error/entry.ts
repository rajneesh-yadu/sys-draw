import { defineQuiz, javaFiles } from '../../kit';

export const finalReassignError = defineQuiz({
  id: 'quiz.final-reassign-error',
  kind: 'spot-the-bug',
  lesson: 'lesson.core.final-keyword',
  prompt: 'Which line stops this class from compiling?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['start = 1;', 'start = total;', 'final int start;', 'int total = start + LIMIT;'],
  answer: 'start = total;',
  explanation:
    'A final local may be assigned exactly once. start = 1 is that one assignment (a "blank final"); the second assignment is a compile error.',
});
