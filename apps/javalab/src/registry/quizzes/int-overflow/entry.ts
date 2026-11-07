import { defineQuiz, javaFiles } from '../../kit';

export const intOverflow = defineQuiz({
  id: 'quiz.int-overflow',
  kind: 'predict-output',
  lesson: 'lesson.core.primitives-vs-references',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'It throws ArithmeticException',
    '2147483648\n2147483648',
    '-2147483648\n2147483648',
    '-2147483648\n-2147483648',
  ],
  answer: '-2147483648\n2147483648',
  explanation:
    'max + 1 is int arithmetic and silently wraps before it is widened to long. Making one operand long (1L) does the addition in 64 bits. Math.addExact would throw instead.',
  trace: 'trace.json',
});
