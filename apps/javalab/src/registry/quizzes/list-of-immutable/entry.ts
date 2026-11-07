import { defineQuiz, javaFiles } from '../../kit';

export const listOfImmutable = defineQuiz({
  id: 'quiz.list-of-immutable',
  kind: 'predict-output',
  lesson: 'lesson.collections.arraylist-vs-linkedlist',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'immutable\n[x] [x]',
    'immutable\n[x, y] [x]',
    'immutable\n[x, y] [x, y]',
    '[x, y] [x, z]',
  ],
  answer: 'immutable\n[x, y] [x]',
  explanation:
    'List.copyOf makes an immutable snapshot: later changes to base do not show, and add throws. (Collections.unmodifiableList would be a live read-only view instead.)',
  trace: 'trace.json',
});
