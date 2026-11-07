import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const stockTie = defineDebugItem({
  id: 'debug.stock-tie',
  title: 'Stock comparison breaks above 127',
  level: 2,
  bug: 'integer-cache',
  topic: 'core',
  symptom:
    'The warehouse screen shows "same stock" for two products with 100 units each, but "different stock" for two products with 500 units each. Nobody changed the code; the numbers just got bigger.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'The map holds Integer objects, not ints. What does == compare for them?',
    'Integer.valueOf caches a small range of values. Which range?',
  ],
  explanation:
    'Map<String, Integer> stores boxed Integers. == compares references, and Integer.valueOf (used by autoboxing) only reuses cached objects for -128..127, so equal counts above 127 are different objects. Compare with equals (Objects.equals is null-safe) or unbox to int first.',
  solution: files('solution'),
  related: ['lesson.core.integer-cache', 'lesson.core.equals-vs-identity'],
});
