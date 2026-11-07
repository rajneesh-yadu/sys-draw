import { defineQuiz, javaFiles } from '../../kit';

export const integerUnboxingCompare = defineQuiz({
  id: 'quiz.integer-unboxing-compare',
  kind: 'predict-output',
  lesson: 'lesson.core.integer-cache',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['true\nfalse\ntrue', 'true\nfalse\nfalse', 'true\ntrue\ntrue', 'false\nfalse\ntrue'],
  answer: 'true\nfalse\ntrue',
  explanation:
    'Comparing an Integer with an int unboxes it, so the values are compared. Two Integers with == compare references. >= and <= always unbox, which is why "neither bigger nor smaller but not ==" is possible.',
  trace: 'trace.json',
});
