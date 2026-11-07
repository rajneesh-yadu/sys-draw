import { defineQuiz, javaFiles } from '../../kit';

export const iteratorRemoveSafe = defineQuiz({
  id: 'quiz.iterator-remove-safe',
  kind: 'predict-output',
  lesson: 'lesson.collections.fail-fast-iterators',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['It throws ConcurrentModificationException', '[1, 3]', '[2, 4]', '[1, 2, 3, 4]'],
  answer: '[2, 4]',
  explanation:
    "Iterator.remove removes the element last returned and updates the iterator's expected modCount, so iteration stays valid. removeIf does the same in one line.",
  trace: 'trace.json',
});
