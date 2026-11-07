import { definePattern, javaFiles } from '../../kit';

export const prototype = definePattern({
  id: 'pattern.prototype',
  name: 'Prototype',
  category: 'creational',

  intent:
    'Create new objects by copying a configured existing one, so callers do not need to know how it was built.',
  problem:
    'Every onboarding invoice starts with the same currency and setup-fee line, and each customer then adds their own lines. Rebuilding that template by hand at every call site repeats setup code, and copying it field by field from outside breaks as soon as a field is added or a list is shared between copies.',
  roles: [
    {
      name: 'Prototype',
      responsibility: 'Declares the copy operation (Copyable<T>.copy()).',
    },
    {
      name: 'ConcretePrototype',
      responsibility:
        'Copies itself, deciding what is shared (immutable parts) and what is duplicated (mutable lists) (Invoice).',
    },
    {
      name: 'Client / Registry',
      responsibility:
        'Keeps configured templates and hands out copies by name (TemplateCatalog.create()).',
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
    'Objects start from a few preset configurations (document templates, default game units, test fixtures).',
    'Building from scratch is expensive (parsed config, loaded data) and copying is cheap.',
    'The copy logic belongs with the class, because only it knows which fields are mutable.',
  ],
  whenNotToUse: [
    'The object is immutable: share it, there is nothing to copy.',
    'The object graph has cycles or external resources (sockets, files): a correct deep copy becomes hard to reason about.',
    'A builder or factory with presets reads just as well and never surprises anyone with shared state.',
  ],
  javaVariants: [
    {
      name: 'Cloneable and clone()',
      note: "Java's built-in hook: a shallow, constructor-less copy. You must deep-copy mutable fields yourself and catch a checked exception, and final fields can't be reassigned. Know it for interviews; prefer a copy constructor.",
      files: javaFiles(
        import.meta.glob('./files/variants/cloneable/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/cloneable',
      ),
    },
    {
      name: 'Record with withers',
      note: 'An immutable record whose with-methods return modified copies. The template can never be corrupted, which removes the deep-copy question.',
      files: javaFiles(
        import.meta.glob('./files/variants/record-withers/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/record-withers',
      ),
    },
  ],
  related: ['pattern.builder', 'pattern.flyweight', 'pattern.factory-method'],
  interviewQs: [
    'Shallow copy vs deep copy: what goes wrong if two invoice copies share one List?',
    'Why does Effective Java advise against Cloneable? What would you use instead?',
    'How does an immutable design remove the need for Prototype?',
  ],
  refactor: {
    title: 'Let a Quote copy itself',
    prompt:
      'QuoteDesk.newQuote() rebuilds each quote from the standard one by reading its fields and re-parsing its lines: it breaks whenever Quote gains a field. Add a public Quote copy() that returns a deep copy (use a private copy constructor), make newQuote() start from standard.copy(), and remove the lines() accessor that leaked the internal list. Keep the tests green.',
    hints: [
      'The private Quote(Quote other) constructor copies every field and makes a new ArrayList of the lines.',
      'Strings and longs are immutable, so copying the references is enough for them.',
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
    checks: ['rule.public-mutable-field'],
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
