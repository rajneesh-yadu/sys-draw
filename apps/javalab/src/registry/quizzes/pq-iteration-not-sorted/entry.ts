import { defineQuiz, javaFiles } from '../../kit';

export const pqIterationNotSorted = defineQuiz({
  id: 'quiz.pq-iteration-not-sorted',
  kind: 'predict-output',
  lesson: 'lesson.collections.priorityqueue',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['51423', '12345', '54321', '15423'],
  answer: '12345',
  explanation:
    'poll always removes the smallest element (a min-heap), so polling until empty yields sorted order. Iterating or printing the queue directly would show heap order instead.',
  trace: 'trace.json',
});
