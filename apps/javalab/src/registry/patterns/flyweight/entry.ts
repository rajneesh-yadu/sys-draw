import { definePattern, javaFiles } from '../../kit';

export const flyweight = definePattern({
  id: 'pattern.flyweight',
  name: 'Flyweight',
  category: 'structural',

  intent:
    'Support huge numbers of small objects by sharing the heavy, immutable part between them and keeping only the varying part per object.',
  problem:
    'A delivery map shows thousands of markers: restaurants, riders, customers. If each marker loads its own copy of the icon image, memory grows with the number of markers even though there are only three different icons.',
  roles: [
    {
      name: 'Flyweight',
      responsibility:
        'The shared, immutable (intrinsic) state and the operations on it; takes extrinsic state as parameters (MarkerIcon.drawAt(x, y)).',
    },
    {
      name: 'FlyweightFactory',
      responsibility:
        'Creates each flyweight once and hands out the shared instance (IconFactory).',
    },
    {
      name: 'Context',
      responsibility:
        'The many light objects: their own (extrinsic) state plus a reference to a flyweight (Marker).',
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
    'Very many objects (tens of thousands or more) repeat the same heavy data: glyphs in a text editor, map markers, game tiles, cached small values.',
    'The repeated part can be made immutable and separated from what varies.',
    'A memory profile shows the duplication actually matters.',
  ],
  whenNotToUse: [
    'There are only a few hundred objects: the saving is noise and the indirection is not.',
    'The shared part is mutable: one change would show up in every object that shares it.',
    'The extrinsic state is costly to pass around or recompute: you trade memory for CPU and complexity.',
  ],
  javaVariants: [
    {
      name: 'Flyweights in the JDK',
      note: 'Integer.valueOf caches -128..127, string literals are interned in the String pool, and Boolean.valueOf returns two constants. This is why == sometimes "works" on boxed numbers and strings, and why you must use equals.',
      files: javaFiles(
        import.meta.glob('./files/variants/jdk-flyweights/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/jdk-flyweights',
      ),
    },
    {
      name: 'Enum constants',
      note: 'When the set of shared kinds is fixed, enum constants are flyweights that need no factory or cache.',
      files: javaFiles(
        import.meta.glob('./files/variants/enum-flyweights/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/enum-flyweights',
      ),
    },
  ],
  related: [
    'pattern.prototype',
    'pattern.composite',
    'pattern.singleton',
    'lesson.core.integer-cache',
    'lesson.core.string-pool',
  ],
  interviewQs: [
    'What is intrinsic vs extrinsic state? Which one goes in the flyweight?',
    'Why must a flyweight be immutable?',
    'Why is `Integer.valueOf(127) == Integer.valueOf(127)` true but the same with 128 false?',
  ],
  refactor: {
    title: 'Share marker icons through an IconFactory',
    prompt:
      'Every Marker builds its own MarkerIcon, so 1,000 markers of two kinds create 1,000 icons. Add an IconFactory with `MarkerIcon icon(String kind)` that creates each kind once and reuses it, have Marker take the shared icon instead of creating one (a record Marker(int x, int y, MarkerIcon icon) works), and let DeliveryMap own the factory. Keep the tests green.',
    hints: [
      'The factory keeps a Map<String, MarkerIcon> and creates an icon only when the kind is missing.',
      'MarkerIcon is already immutable, which is what makes sharing safe.',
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
