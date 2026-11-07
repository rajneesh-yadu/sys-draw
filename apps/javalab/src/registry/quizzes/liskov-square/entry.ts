import { defineQuiz, javaFiles } from '../../kit';

export const liskovSquare = defineQuiz({
  id: 'quiz.liskov-square',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['20 16', '20 25', '20 20', '16 16'],
  answer: '20 16',
  explanation:
    'Code written for Rectangle expects width and height to be independent; a Square breaks that expectation (Liskov Substitution). The usual fix: no inheritance between them.',
  trace: 'trace.json',
});
