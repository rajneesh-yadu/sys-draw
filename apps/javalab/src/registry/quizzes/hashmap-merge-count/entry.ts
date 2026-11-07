import { defineQuiz, javaFiles } from '../../kit';

export const hashmapMergeCount = defineQuiz({
  id: 'quiz.hashmap-merge-count',
  kind: 'predict-output',
  lesson: 'lesson.collections.hashmap-internals',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['{a=3, b=1, n=2}', '{a=3, n=2, b=1}', '{b=1, a=3, n=2}', '{a=1, b=1, n=1}'],
  answer: '{a=3, b=1, n=2}',
  explanation:
    'merge puts 1 for a new key and otherwise combines old and new with Integer::sum. TreeMap prints keys in sorted order.',
  trace: 'trace.json',
});
