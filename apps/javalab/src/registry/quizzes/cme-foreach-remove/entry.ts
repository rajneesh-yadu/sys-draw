import { defineQuiz, javaFiles } from '../../kit';

export const cmeForeachRemove = defineQuiz({
  id: 'quiz.cme-foreach-remove',
  kind: 'predict-output',
  lesson: 'lesson.collections.fail-fast-iterators',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[cy]', '[ana, bob, cy]', 'CME', '[bob, cy]'],
  answer: 'CME',
  explanation:
    "Removing through the list (not the iterator) bumps modCount; the next call to the iterator's next() notices and throws ConcurrentModificationException.",
  trace: 'trace.json',
});
