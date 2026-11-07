import { defineQuiz, javaFiles } from '../../kit';

export const optionalOrelseEager = defineQuiz({
  id: 'quiz.optional-orelse-eager',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'ana\nloading default\nana',
    'loading default\nana\nloading default\nana',
    'loading default\nana\nana',
    'ana\nana',
  ],
  answer: 'loading default\nana\nana',
  explanation:
    "orElse's argument is an ordinary expression, evaluated before the call even when the value is present. orElseGet takes a supplier and only calls it when empty.",
  trace: 'trace.json',
});
