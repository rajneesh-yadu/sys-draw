import { defineQuiz, javaFiles } from '../../kit';

export const arraylistRemoveIntVsObject = defineQuiz({
  id: 'quiz.arraylist-remove-int-vs-object',
  kind: 'predict-output',
  lesson: 'lesson.collections.arraylist-vs-linkedlist',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[10, 30]', '[10, 20, 30]', '[20, 30]', '[10, 30, 1]'],
  answer: '[10, 30]',
  explanation:
    'remove(1) with an int picks remove(int index): it removes 20. remove(Integer.valueOf(1)) picks remove(Object) and removes the value 1.',
  trace: 'trace.json',
});
