import { defineQuiz, javaFiles } from '../../kit';

export const integerDivision = defineQuiz({
  id: 'quiz.integer-division',
  kind: 'predict-output',
  lesson: 'lesson.core.primitives-vs-references',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['0\n75\n-4 1', '75\n75\n-3 -1', '0\n75\n-3 -1', '0.75\n75\n-3 -1'],
  answer: '0\n75\n-3 -1',
  explanation:
    'int division truncates: 3 / 4 is 0. Multiply first to keep the digits. Truncation is toward zero, so -7 / 2 is -3 and the remainder takes the sign of the dividend.',
  trace: 'trace.json',
});
