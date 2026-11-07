import { defineQuiz, javaFiles } from '../../kit';

export const primitiveCopy = defineQuiz({
  id: 'quiz.primitive-copy',
  kind: 'predict-output',
  lesson: 'lesson.core.primitives-vs-references',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['6 6 1', '5 6 0', '6 6 0', '5 6 1'],
  answer: '5 6 1',
  explanation:
    'b = a copies the number, so b++ leaves a alone. c2 = c1 copies the reference: both names reach one Counter, so the increment is visible through c1.',
  trace: 'trace.json',
});
