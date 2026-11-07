import { defineQuiz, javaFiles } from '../../kit';

export const overloadWideningBoxing = defineQuiz({
  id: 'quiz.overload-widening-boxing',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'long\nObject\nObject',
    'long\nInteger\nObject',
    'varargs\nInteger\nObject',
    'Integer\nInteger\nObject',
  ],
  answer: 'long\nInteger\nObject',
  explanation:
    'Overload resolution tries widening first (int → long), then boxing, then varargs. An Integer argument matches f(Integer) exactly; a String only fits Object.',
  trace: 'trace.json',
});
