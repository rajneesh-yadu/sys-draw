import { defineQuiz, javaFiles } from '../../kit';

export const arraylistAslistFixed = defineQuiz({
  id: 'quiz.arraylist-aslist-fixed',
  kind: 'predict-output',
  lesson: 'lesson.collections.arraylist-vs-linkedlist',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['z\nfixed size', 'a\nfixed size', 'z', 'a'],
  answer: 'z\nfixed size',
  explanation:
    'Arrays.asList returns a fixed-size list backed by the array: set writes through to arr, but add and remove throw UnsupportedOperationException.',
  trace: 'trace.json',
});
