import { defineQuiz, javaFiles } from '../../kit';

export const abstractTemplate = defineQuiz({
  id: 'quiz.abstract-template',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'SALES|end',
    'It does not compile: Report is abstract',
    'SALES|sales=42|end',
    'REPORT|sales=42|end',
  ],
  answer: 'SALES|sales=42|end',
  explanation:
    'render is final and calls methods that subclasses fill in (Template Method). header has a default that SalesReport overrides; body has none, so every subclass must provide it.',
  trace: 'trace.json',
});
