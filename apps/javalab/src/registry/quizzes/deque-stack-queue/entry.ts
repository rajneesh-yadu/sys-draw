import { defineQuiz, javaFiles } from '../../kit';

export const dequeStackQueue = defineQuiz({
  id: 'quiz.deque-stack-queue',
  kind: 'predict-output',
  lesson: 'lesson.collections.arraydeque',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['0 3 [2, 1]', '2 3 [0, 1]', '0 3 [1, 2]', '3 0 [1, 2]'],
  answer: '0 3 [2, 1]',
  explanation:
    'push and offerFirst add at the head, offer at the tail: [0, 2, 1, 3]. pop takes the head (0), pollLast the tail (3).',
  trace: 'trace.json',
});
