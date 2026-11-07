import { defineQuiz, javaFiles } from '../../kit';

export const charArithmetic = defineQuiz({
  id: 'quiz.char-arithmetic',
  kind: 'predict-output',
  lesson: 'lesson.core.primitives-vs-references',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['66\n66\nA1', 'B\nB\nB', 'B\nB\nA1', '66\nB\nA1'],
  answer: '66\nB\nA1',
  explanation:
    'char + int promotes to int (65 + 1). Casting back gives the char B. With a String on the left, + is concatenation evaluated left to right.',
  trace: 'trace.json',
});
