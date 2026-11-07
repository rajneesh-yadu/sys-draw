import { defineQuiz, javaFiles } from '../../kit';

export const streamNoTerminal = defineQuiz({
  id: 'quiz.stream-no-terminal',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'built',
    'built\nmapping a\nmapping b\n2',
    'mapping a\nmapping b\nbuilt\n2',
    'built\n2',
  ],
  answer: 'built\n2',
  explanation:
    'Nothing runs until a terminal operation. And since Java 9, count() may skip map entirely when it can compute the size from the source (map cannot change the number of elements).',
  trace: 'trace.json',
});
