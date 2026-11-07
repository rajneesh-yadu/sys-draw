import { defineQuiz, javaFiles } from '../../kit';

export const textBlock = defineQuiz({
  id: 'quiz.text-block',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['4 true', '3 true', '3 false', '5 false'],
  answer: '3 true',
  explanation:
    'A text block strips the common indentation, and since the closing """ is on the last line there is no trailing newline. The content starts right after the opening line break.',
  trace: 'trace.json',
});
