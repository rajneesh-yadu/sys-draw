import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const cartMutableKey = defineDebugItem({
  id: 'debug.cart-mutable-key',
  title: 'Items cannot be removed from the cart',
  level: 3,
  bug: 'mutable-key',
  topic: 'collections',
  symptom:
    'A customer adds the same book twice, then presses Remove: the book stays in the cart and the cart now shows two lines for it. Removing a book that was added once works.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'What happens to a HashSet element whose hashCode changes after it was added?',
    'Which fields of LineItem can change while it sits in the set?',
  ],
  explanation:
    "LineItem's hashCode includes the quantity, and addOne() changes the quantity while the item is inside a HashSet. The item stays in the bucket of its old hash, so contains/remove look in the wrong bucket and miss it. Keys of hash-based collections must not change their hashCode: base equals/hashCode on the immutable sku only (or keep quantities in a Map<String, Integer>).",
  solution: files('solution'),
  related: ['lesson.collections.hashset', 'lesson.collections.hashmap-internals'],
});
