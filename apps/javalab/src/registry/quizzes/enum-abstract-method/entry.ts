import { defineQuiz, javaFiles } from '../../kit';

export const enumAbstractMethod = defineQuiz({
  id: 'quiz.enum-abstract-method',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['6 1', '12 2', '12 1', '7 0'],
  answer: '12 1',
  explanation:
    'Each constant has its own body (constant-specific methods): ADD gives 1 + 3 = 4, then MUL gives 4 * 3 = 12. Ordinals start at 0.',
  trace: 'trace.json',
});
