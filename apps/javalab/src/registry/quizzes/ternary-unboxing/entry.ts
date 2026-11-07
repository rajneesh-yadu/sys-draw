import { defineQuiz, javaFiles } from '../../kit';

export const ternaryUnboxing = defineQuiz({
  id: 'quiz.ternary-unboxing',
  kind: 'predict-output',
  lesson: 'lesson.core.integer-cache',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['NPE', 'It does not compile', 'value null', 'value 0'],
  answer: 'NPE',
  explanation:
    "One branch is an int, so the conditional expression has type int: cached()'s null is unboxed, throwing NullPointerException, before it is boxed back into value.",
  trace: 'trace.json',
});
