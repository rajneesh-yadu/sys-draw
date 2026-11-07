import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const priceLookup = defineDebugItem({
  id: 'debug.price-lookup',
  title: 'Prices go missing in the catalogue',
  level: 2,
  bug: 'equals-hashcode',
  topic: 'oop',
  symptom:
    'The catalogue says every product is "not found", although catalogue.add(new Sku("A-100"), 999) ran a moment earlier. Two equal Sku objects compare equal with equals(), yet the HashMap cannot find one with the other.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'How does a HashMap find the bucket for a key before it ever calls equals?',
    'Sku overrides one of the two methods of the equals/hashCode contract.',
  ],
  explanation:
    'HashMap and HashSet first pick a bucket by hashCode() and only then compare with equals(). Sku overrode equals but kept Object.hashCode, so two equal SKUs land in different buckets and the lookup never meets the stored key. Override both together (or make Sku a record, which generates both).',
  solution: files('solution'),
  related: [
    'lesson.core.equals-vs-identity',
    'lesson.collections.hashmap-internals',
    'lesson.collections.hashset',
  ],
});
