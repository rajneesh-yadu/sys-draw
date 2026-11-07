import { defineQuiz, javaFiles } from '../../kit';

export const hashmapPutReturns = defineQuiz({
  id: 'quiz.hashmap-put-returns',
  kind: 'predict-output',
  lesson: 'lesson.collections.hashmap-internals',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['null\nv1\nnull\nv3', 'v1\nv2\nv3\nv3', 'null\nv1\nv2\nv2', 'null\nnull\nv2\nv2'],
  answer: 'null\nv1\nv2\nv2',
  explanation:
    'put returns the previous value (null at first). putIfAbsent leaves an existing value alone and returns it.',
  trace: 'trace.json',
});
