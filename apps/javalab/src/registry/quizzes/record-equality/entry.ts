import { defineQuiz, javaFiles } from '../../kit';

export const recordEquality = defineQuiz({
  id: 'quiz.record-equality',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'false false Point[x=1, y=2]',
    'true false Point@1b6d3586',
    'true true Point[x=1, y=2]',
    'true false Point[x=1, y=2]',
  ],
  answer: 'true false Point[x=1, y=2]',
  explanation:
    'Records generate equals, hashCode and toString from their components. withX makes a new object, equal but not identical. The compact constructor validates the fields.',
  trace: 'trace.json',
});
