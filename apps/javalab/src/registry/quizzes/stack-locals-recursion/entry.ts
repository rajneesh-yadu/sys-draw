import { defineQuiz, javaFiles } from '../../kit';

export const stackLocalsRecursion = defineQuiz({
  id: 'quiz.stack-locals-recursion',
  kind: 'predict-output',
  lesson: 'lesson.core.stack-vs-heap',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['10 in 5 frames', '10 in 4 frames', '4 in 5 frames', '10 in 1 frames'],
  answer: '10 in 5 frames',
  explanation:
    'Each call gets its own stack frame with its own n and rest: sum(4) down to sum(0) is five frames. The static depth lives once, outside any frame.',
  trace: 'trace.json',
});
