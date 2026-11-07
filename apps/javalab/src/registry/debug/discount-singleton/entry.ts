import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const discountSingleton = defineDebugItem({
  id: 'debug.discount-singleton',
  title: 'Two checkouts share one discount',
  level: 3,
  bug: 'wrong-pattern',
  topic: 'patterns',
  symptom:
    'Two shoppers check out at the same time; one has a 10% voucher, the other none. Both get the discount, or neither does, depending on who started last. The bug report says "PriceCalculator returns the wrong total".',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'How many PriceCalculator objects exist while two Checkouts are alive?',
    'Singleton fits stateless or truly global things. A discount belongs to one checkout.',
  ],
  explanation:
    'PriceCalculator was made a Singleton but holds per-checkout state (the discount). Every Checkout writes its discount into the one shared instance, so the last writer wins for everyone. Singleton is the wrong pattern for per-use state: give each Checkout its own calculator (or pass the discount in as a Strategy) and delete the global instance.',
  solution: files('solution'),
  related: ['pattern.singleton', 'pattern.strategy', 'rule.mutable-static-state'],
});
