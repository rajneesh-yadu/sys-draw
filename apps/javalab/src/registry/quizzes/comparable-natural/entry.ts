import { defineQuiz, javaFiles } from '../../kit';

export const comparableNatural = defineQuiz({
  id: 'quiz.comparable-natural',
  kind: 'predict-output',
  lesson: 'lesson.collections.comparable-vs-comparator',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    '[0.9, 1.2, 1.10] max 0.9',
    '[0.9, 1.2, 1.10] max 1.10',
    '[1.10, 1.2, 0.9] max 1.10',
    '[0.9, 1.10, 1.2] max 1.2',
  ],
  answer: '[0.9, 1.2, 1.10] max 1.10',
  explanation:
    'compareTo compares numbers, not strings, so 1.2 < 1.10. Collections.sort and max both use the natural order.',
  trace: 'trace.json',
});
