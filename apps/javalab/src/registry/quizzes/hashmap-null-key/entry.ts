import { defineQuiz, javaFiles } from '../../kit';

export const hashmapNullKey = defineQuiz({
  id: 'quiz.hashmap-null-key',
  kind: 'predict-output',
  lesson: 'lesson.collections.hashmap-internals',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['2 2 true null', 'It throws NullPointerException', '2 2 false null', '3 1 true null'],
  answer: '2 2 true null',
  explanation:
    'HashMap allows one null key (stored in bucket 0) and null values. The second put(null, ...) replaces the value. get returns null both for "maps to null" and "absent", so use containsKey to tell them apart.',
  trace: 'trace.json',
});
