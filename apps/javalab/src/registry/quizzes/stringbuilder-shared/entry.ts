import { defineQuiz, javaFiles } from '../../kit';

export const stringbuilderShared = defineQuiz({
  id: 'quiz.stringbuilder-shared',
  kind: 'predict-output',
  lesson: 'lesson.core.string-pool',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['ab abcd', 'abcdef abcdef', 'abcdef abcd', 'abcd abcd'],
  answer: 'abcdef abcd',
  explanation:
    'a and b refer to one mutable StringBuilder, so both appends change it. toString() copied "abcd" into a new immutable String at that moment.',
  trace: 'trace.json',
});
