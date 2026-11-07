import { defineQuiz, javaFiles } from '../../kit';

export const pqMaxHeap = defineQuiz({
  id: 'quiz.pq-max-heap',
  kind: 'predict-output',
  lesson: 'lesson.collections.priorityqueue',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['backup email', 'deploy backup', 'email deploy', 'deploy email'],
  answer: 'deploy email',
  explanation:
    'The reversed comparator turns the min-heap into a max-heap: the highest priority comes out first. peek looks at the next one without removing it.',
  trace: 'trace.json',
});
