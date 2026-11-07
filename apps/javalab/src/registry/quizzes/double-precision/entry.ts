import { defineQuiz, javaFiles } from '../../kit';

export const doublePrecision = defineQuiz({
  id: 'quiz.double-precision',
  kind: 'predict-output',
  lesson: 'lesson.core.primitives-vs-references',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['true\ntrue', 'false\nfalse', 'true\nfalse', 'false\ntrue'],
  answer: 'false\ntrue',
  explanation:
    '0.1 and 0.2 have no exact binary representation, so the double sum is 0.30000000000000004. BigDecimal from Strings is exact, which is why money uses BigDecimal (or long cents).',
  trace: 'trace.json',
});
