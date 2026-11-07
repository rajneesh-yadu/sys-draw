import { defineQuiz, javaFiles } from '../../kit';

export const methodRefKinds = defineQuiz({
  id: 'quiz.method-ref-kinds',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['42\nOK false 0', '411\nOK true 0', '42\nok true 0', '42\nOK true 0'],
  answer: '42\nOK true 0',
  explanation:
    'Static method (Integer::parseInt), unbound instance method where the first argument is the receiver (String::toUpperCase, String::startsWith), and constructor reference (ArrayList::new).',
  trace: 'trace.json',
});
