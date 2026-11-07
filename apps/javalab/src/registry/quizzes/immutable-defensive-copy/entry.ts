import { defineQuiz, javaFiles } from '../../kit';

export const immutableDefensiveCopy = defineQuiz({
  id: 'quiz.immutable-defensive-copy',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['It throws UnsupportedOperationException', '[]', '[tea]', '[tea, cake]'],
  answer: '[tea]',
  explanation:
    "The constructor copies the list, so later changes to the caller's list cannot reach the Order. List.copyOf is also unmodifiable, so the getter can hand it out safely.",
  trace: 'trace.json',
});
