import { defineQuiz, javaFiles } from '../../kit';

export const longCacheEqualsType = defineQuiz({
  id: 'quiz.long-cache-equals-type',
  kind: 'predict-output',
  lesson: 'lesson.core.integer-cache',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['true\ntrue\ntrue', 'false\ntrue\ntrue', 'true\nfalse\ntrue', 'false\ntrue\nfalse'],
  answer: 'false\ntrue\ntrue',
  explanation:
    '42 boxes to an Integer, and Long.equals is false for anything that is not a Long. id == 42 unboxes id and compares numbers, so it is true.',
  trace: 'trace.json',
});
