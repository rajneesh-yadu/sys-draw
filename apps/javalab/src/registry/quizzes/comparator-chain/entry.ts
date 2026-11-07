import { defineQuiz, javaFiles } from '../../kit';

export const comparatorChain = defineQuiz({
  id: 'quiz.comparator-chain',
  kind: 'predict-output',
  lesson: 'lesson.collections.comparable-vs-comparator',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['ana cy bo', 'cy bo ana', 'ana bo cy', 'bo cy ana'],
  answer: 'ana bo cy',
  explanation:
    'Highest score first (ana 9), and ties on score are broken by name ascending: bo before cy.',
  trace: 'trace.json',
});
