import { defineQuiz, javaFiles } from '../../kit';

export const recordCompactNormalise = defineQuiz({
  id: 'quiz.record-compact-normalise',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'ana@example.com\nfalse',
    'It throws IllegalArgumentException',
    '  Ana@Example.COM \nfalse',
    'ana@example.com\ntrue',
  ],
  answer: 'ana@example.com\ntrue',
  explanation:
    'A compact constructor can reassign the parameters before they are stored in the final fields, so every Email is normalised, and equality works on the normalised value.',
  trace: 'trace.json',
});
