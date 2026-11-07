import { defineQuiz, javaFiles } from '../../kit';

export const treemapNullKey = defineQuiz({
  id: 'quiz.treemap-null-key',
  kind: 'predict-output',
  lesson: 'lesson.collections.treemap',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['null', 'no null keys\nnull', 'b', 'no null keys\nb'],
  answer: 'no null keys\nb',
  explanation:
    'TreeMap must compare keys, and natural ordering cannot compare null, so put(null, ...) throws NullPointerException. HashMap allows one null key.',
  trace: 'trace.json',
});
