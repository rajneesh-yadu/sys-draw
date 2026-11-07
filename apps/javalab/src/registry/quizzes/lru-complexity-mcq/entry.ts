import { defineQuiz } from '../../kit';

export const lruComplexityMcq = defineQuiz({
  id: 'quiz.lru-complexity-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.linkedhashmap-lru',
  prompt: 'Why does an LRU cache combine a hash map with a doubly linked list?',
  options: [
    'The map stores values and the list stores their hash codes',
    'The list keeps keys sorted for binary search',
    'Two structures halve the memory use',
    'The map finds an entry in O(1); the list moves it to the front and evicts the tail in O(1)',
  ],
  answer:
    'The map finds an entry in O(1); the list moves it to the front and evicts the tail in O(1)',
  explanation:
    'Neither structure alone gives O(1) for both lookup and recency updates. LinkedHashMap is exactly this combination.',
});
