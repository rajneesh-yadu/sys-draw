import { defineQuiz, javaFiles } from '../../kit';

export const finallyReturnValueCopied = defineQuiz({
  id: 'quiz.finally-return-value-copied',
  kind: 'predict-output',
  lesson: 'lesson.core.exceptions-finally',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['99', '1', '100', 'It does not compile'],
  answer: '1',
  explanation:
    'The value of x is evaluated and saved when return x runs; finally then changes the variable, not the saved return value. (With a mutable object, changes to the object would show.)',
  trace: 'trace.json',
});
