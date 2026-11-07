import { defineQuiz, javaFiles } from '../../kit';

export const cowListSnapshot = defineQuiz({
  id: 'quiz.cow-list-snapshot',
  kind: 'predict-output',
  lesson: 'lesson.collections.fail-fast-iterators',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    '4 [a, b, a!, b!]',
    'It never ends',
    '2 [a, b, a!, b!]',
    'It throws ConcurrentModificationException',
  ],
  answer: '2 [a, b, a!, b!]',
  explanation:
    'A CopyOnWriteArrayList iterator walks the array as it was when the loop started; every add copies the array. So the loop sees 2 elements and never fails.',
  trace: 'trace.json',
});
