import { defineQuiz, javaFiles } from '../../kit';

export const sublistView = defineQuiz({
  id: 'quiz.sublist-view',
  kind: 'predict-output',
  lesson: 'lesson.collections.arraylist-vs-linkedlist',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[1, 5]', '[2, 3]', '[1, 2, 3, 4, 5]', '[1, 4, 5]'],
  answer: '[1, 4, 5]',
  explanation:
    'subList(1, 3) is a view of indexes 1 and 2 (end exclusive). Clearing the view removes those elements from the backing list.',
  trace: 'trace.json',
});
