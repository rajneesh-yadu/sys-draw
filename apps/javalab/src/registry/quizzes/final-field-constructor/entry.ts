import { defineQuiz, javaFiles } from '../../kit';

export const finalFieldConstructor = defineQuiz({
  id: 'quiz.final-field-constructor',
  kind: 'predict-output',
  lesson: 'lesson.core.final-keyword',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['acc-1:50', 'acc-1:0', 'It does not compile: id is never set', 'acc-1:75'],
  answer: 'acc-1:75',
  explanation:
    'A final field must be assigned exactly once, in every constructor path; this constructor does. balance is not final and changes freely.',
  trace: 'trace.json',
});
