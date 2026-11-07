import { defineQuiz, javaFiles } from '../../kit';

export const lruAccessOrder = defineQuiz({
  id: 'quiz.lru-access-order',
  kind: 'predict-output',
  lesson: 'lesson.collections.linkedhashmap-lru',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[a, c]', '[b, c]', '[a, b, c]', '[c, a]'],
  answer: '[a, c]',
  explanation:
    'With accessOrder = true, get("a") moves a to the most recent end: order b, a. Adding c makes the size 3, so the eldest (b) is evicted: an LRU cache in a few lines.',
  trace: 'trace.json',
});
