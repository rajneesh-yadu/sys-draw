import { defineQuiz, javaFiles } from '../../kit';

export const privateNotOverridden = defineQuiz({
  id: 'quiz.private-not-overridden',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['parent', 'It does not compile', 'child', 'It throws IllegalAccessError'],
  answer: 'parent',
  explanation:
    "Private methods are not inherited, so Child.id() does not override Parent.id(): it is an unrelated method. show() calls Parent's private id().",
  trace: 'trace.json',
});
