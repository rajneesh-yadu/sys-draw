import { defineQuiz, javaFiles } from '../../kit';

export const varInference = defineQuiz({
  id: 'quiz.var-inference',
  kind: 'mcq',
  topic: 'modern',
  prompt: 'What is the static type of `list` in this code?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['ArrayList<String>', 'Object', 'List<String>', 'var'],
  answer: 'ArrayList<String>',
  explanation:
    "var infers exactly the initialiser's type, here ArrayList<String>, not the List interface. It is still static typing: list cannot later hold something else.",
  trace: 'trace.json',
});
