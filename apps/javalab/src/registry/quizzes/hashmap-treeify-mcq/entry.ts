import { defineQuiz } from '../../kit';

export const hashmapTreeifyMcq = defineQuiz({
  id: 'quiz.hashmap-treeify-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.hashmap-internals',
  prompt: 'In Java 8+ HashMap, when does a bucket turn from a linked list into a red-black tree?',
  options: [
    'When the map is 75% full',
    'When it holds more than 8 entries and the table has at least 64 buckets',
    'As soon as two keys collide',
    'Only for String keys',
  ],
  answer: 'When it holds more than 8 entries and the table has at least 64 buckets',
  explanation:
    'TREEIFY_THRESHOLD is 8 and MIN_TREEIFY_CAPACITY is 64; with a smaller table HashMap resizes instead. The load factor (0.75) controls resizing, not treeification.',
});
