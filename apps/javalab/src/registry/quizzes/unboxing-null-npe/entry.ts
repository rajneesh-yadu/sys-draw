import { defineQuiz, javaFiles } from '../../kit';

export const unboxingNullNpe = defineQuiz({
  id: 'quiz.unboxing-null-npe',
  kind: 'predict-output',
  lesson: 'lesson.core.integer-cache',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['pencils null\npens 3', 'NPE\npens 0', 'NPE\npens 3', 'pencils 0\npens 3'],
  answer: 'NPE\npens 3',
  explanation:
    'get returns null for a missing key, and assigning null to an int unboxes it: NullPointerException. getOrDefault avoids it.',
  trace: 'trace.json',
});
