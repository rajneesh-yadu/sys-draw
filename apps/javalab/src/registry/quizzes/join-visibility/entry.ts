import { defineQuiz, javaFiles } from '../../kit';

export const joinVisibility = defineQuiz({
  id: 'quiz.join-visibility',
  kind: 'predict-output',
  topic: 'concurrency',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['Anything up to 2000', '1000', '2000', '0'],
  answer: '2000',
  explanation:
    'The threads never overlap: each is joined before the next starts, and join creates a happens-before edge, so main sees every write. Run them at the same time and updates would be lost.',
  trace: 'trace.json',
});
