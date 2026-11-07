import { defineQuiz, javaFiles } from '../../kit';

export const hashmapMutableKey = defineQuiz({
  id: 'quiz.hashmap-mutable-key',
  kind: 'predict-output',
  lesson: 'lesson.collections.hashmap-internals',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['found\nnull\n1', 'found\nfound\n1', 'null\nnull\n1', 'null\nfound\n1'],
  answer: 'null\nnull\n1',
  explanation:
    'The entry sits in the bucket of the old hash of ["a"]. After the key changes, get(key) looks in the bucket of ["a", "b"]; get(List.of("a")) finds the right bucket but equals fails against the changed key. The entry is stranded. Keys must be immutable.',
  trace: 'trace.json',
});
