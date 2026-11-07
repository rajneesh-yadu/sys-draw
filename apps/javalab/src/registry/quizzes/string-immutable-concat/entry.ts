import { defineQuiz, javaFiles } from '../../kit';

export const stringImmutableConcat = defineQuiz({
  id: 'quiz.string-immutable-concat',
  kind: 'predict-output',
  lesson: 'lesson.core.string-pool',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['JAVA ROCKS jovo', 'java rocks jovo', 'jovo jovo', 'java jovo'],
  answer: 'java jovo',
  explanation:
    "Strings are immutable: concat and toUpperCase return new Strings, and their results are thrown away. Only replace's result is kept, in t.",
  trace: 'trace.json',
});
