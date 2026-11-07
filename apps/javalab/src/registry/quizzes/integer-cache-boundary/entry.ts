import { defineQuiz, javaFiles } from '../../kit';

export const integerCacheBoundary = defineQuiz({
  id: 'quiz.integer-cache-boundary',
  kind: 'predict-output',
  lesson: 'lesson.core.integer-cache',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['false\nfalse\ntrue', 'true\nfalse\nfalse', 'true\nfalse\ntrue', 'true\ntrue\ntrue'],
  answer: 'true\nfalse\ntrue',
  explanation:
    'Autoboxing calls Integer.valueOf, which returns cached objects for -128..127. 128 is outside the cache, so each box is a new object: == is false, equals is true.',
  trace: 'trace.json',
});
