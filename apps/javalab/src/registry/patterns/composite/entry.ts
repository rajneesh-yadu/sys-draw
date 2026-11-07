import { definePattern, javaFiles } from '../../kit';

export const composite = definePattern({
  id: 'pattern.composite',
  name: 'Composite',
  category: 'structural',

  intent:
    'Compose objects into trees and let clients treat a single object and a group of objects the same way.',
  problem:
    'A shop sells products and bundles, and bundles can contain other bundles. If Bundle keeps one list of products and another of bundles, every operation (price, weight, stock check) needs a loop per kind, and adding a third kind of item (a gift card) edits all of them.',
  roles: [
    {
      name: 'Component',
      responsibility: 'The common interface of leaves and composites (PriceItem).',
    },
    { name: 'Leaf', responsibility: 'An item with no children (Product).' },
    {
      name: 'Composite',
      responsibility:
        'Holds child Components and implements the operation by combining theirs (Bundle.price()).',
    },
    {
      name: 'Client',
      responsibility: 'Calls price() on any item without checking which kind it is (Main).',
    },
  ],
  structure: javaFiles(
    import.meta.glob('./files/structure/**/*.java', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
    'files/structure',
  ),
  example: javaFiles(
    import.meta.glob('./files/example/**/*.java', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
    'files/example',
  ),
  trace: 'trace.json',
  whenToUse: [
    'The data is naturally a tree: bundles of products, folders of files, org charts, UI widgets, expression trees.',
    'Callers should not care whether they hold one item or a group.',
    'Operations are recursive: total price, total size, render, validate.',
  ],
  whenNotToUse: [
    'The structure is flat: a list is enough.',
    'Leaves and groups need very different operations, so the shared interface would be full of methods that do not apply (an ISP smell).',
    'Very deep or shared (DAG) structures: recursion depth and double counting need care; consider an explicit traversal.',
  ],
  javaVariants: [
    {
      name: 'Sealed interface and records',
      note: 'Java 21: a sealed interface of records plus a pattern-matching switch. The compiler checks every kind is handled. Adding an operation is easy, adding a kind edits every switch: the opposite trade-off to the classic version.',
      files: javaFiles(
        import.meta.glob('./files/variants/sealed-records/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/sealed-records',
      ),
    },
  ],
  related: ['pattern.decorator', 'pattern.flyweight', 'rule.switch-on-type'],
  interviewQs: [
    'Where should add() and remove() live: on the Component interface (transparent) or only on the Composite (safe)? What does each cost?',
    'How would you stop a bundle from containing itself?',
    'How do Composite and Decorator differ, given both hold children of their own interface type?',
  ],
  refactor: {
    title: 'Treat products and bundles the same way',
    prompt:
      'Bundle keeps a List<Product> and a List<Bundle> and prices them with two loops. Add a PriceItem interface (name() and price()) implemented by Product and Bundle, keep one List<PriceItem> in Bundle with an add(PriceItem) method, and price it with one loop. addProduct() and addBundle() can stay as shortcuts to add(). Keep the tests green.',
    hints: [
      'A record implements an interface method with its accessor: record Product(String name, long price) implements PriceItem.',
      'Bundle.price() no longer needs to know what kind each item is.',
    ],
    starter: javaFiles(
      import.meta.glob('./files/refactor/starter/**/*.java', {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
      'files/refactor/starter',
    ),
    keepGreen: javaFiles(
      import.meta.glob('./files/refactor/keep-green/**/*.java', {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
      'files/refactor/keep-green',
    ),
    goal: javaFiles(
      import.meta.glob('./files/refactor/goal/**/*.java', {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
      'files/refactor/goal',
    ),
    checks: [],
    solution: javaFiles(
      import.meta.glob('./files/refactor/solution/**/*.java', {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
      'files/refactor/solution',
    ),
  },
});
