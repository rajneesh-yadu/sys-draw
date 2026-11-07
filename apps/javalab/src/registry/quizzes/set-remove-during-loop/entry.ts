import { defineQuiz, javaFiles } from '../../kit';

export const setRemoveDuringLoop = defineQuiz({
  id: 'quiz.set-remove-during-loop',
  kind: 'predict-output',
  lesson: 'lesson.collections.hashset',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['2 false false', '2 true false', '1 true false', '3 true true'],
  answer: '2 true false',
  explanation:
    'removeIf drops 2, 4, 6. retainAll keeps only the intersection with {3, 5, 7}: {3, 5}. 7 was never in s.',
  trace: 'trace.json',
});
