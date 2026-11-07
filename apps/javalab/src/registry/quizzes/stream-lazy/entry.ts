import { defineQuiz, javaFiles } from '../../kit';

export const streamLazy = defineQuiz({
  id: 'quiz.stream-lazy',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'cy',
    'see cy; cy',
    'see ana; see bob; see cy; see dee; cy',
    'see ana; see bob; see cy; cy',
  ],
  answer: 'see ana; see bob; see cy; cy',
  explanation:
    'Streams are lazy and process one element at a time through the whole pipeline. findFirst short-circuits, so "dee" is never looked at.',
  trace: 'trace.json',
});
