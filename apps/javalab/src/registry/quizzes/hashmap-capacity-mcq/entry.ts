import { defineQuiz } from '../../kit';

export const hashmapCapacityMcq = defineQuiz({
  id: 'quiz.hashmap-capacity-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.hashmap-internals',
  prompt:
    'A HashMap is created with `new HashMap<>()` and 13 entries are added. How many buckets does its table have?',
  options: ['64', '13', '32', '16'],
  answer: '32',
  explanation:
    'The default capacity is 16 with load factor 0.75, so the threshold is 12. The 13th entry triggers a resize, doubling the table to 32.',
});
