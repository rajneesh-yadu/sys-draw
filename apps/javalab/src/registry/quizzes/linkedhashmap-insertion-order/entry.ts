import { defineQuiz, javaFiles } from '../../kit';

export const linkedhashmapInsertionOrder = defineQuiz({
  id: 'quiz.linkedhashmap-insertion-order',
  kind: 'predict-output',
  lesson: 'lesson.collections.linkedhashmap-lru',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['{z=3, a=2}', '{a=2, z=3}', '{z=1, a=2, z=3}', '{a=2, z=1}'],
  answer: '{z=3, a=2}',
  explanation:
    'By default LinkedHashMap keeps insertion order, and re-putting an existing key does not move it. get changes order only in access-order mode.',
  trace: 'trace.json',
});
