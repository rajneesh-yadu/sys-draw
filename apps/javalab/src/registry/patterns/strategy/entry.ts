import { definePattern, javaFiles } from '../../kit';

export const strategy = definePattern({
  id: 'pattern.strategy',
  name: 'Strategy',
  category: 'behavioral',
  intent:
    'Define a family of interchangeable algorithms behind one interface, so the code that uses them can switch algorithm without changing.',
  problem:
    'A class picks its behaviour with a growing switch or if-else on a type ("hourly", "flat", "weekend"). Every new variant edits that class, and the variants cannot be tested on their own.',
  roles: [
    { name: 'Strategy', responsibility: 'The interface every algorithm implements (FeeStrategy).' },
    {
      name: 'ConcreteStrategy',
      responsibility: 'One algorithm, in its own class (HourlyFee, FlatFee).',
    },
    {
      name: 'Context',
      responsibility:
        'Holds a Strategy and delegates the varying step to it; never checks which one it has (Checkout).',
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
    'Several variants of one algorithm are chosen at runtime or by configuration (pricing, sorting, routing, retry policies).',
    'You want to add a variant by adding a class, without editing the class that uses it (Open/Closed).',
    'Each variant deserves its own unit tests.',
  ],
  whenNotToUse: [
    'There are only one or two variants and no sign of more: a plain method or a boolean is simpler.',
    'The variants need very different inputs, so one interface would be forced or leaky.',
    'The choice never changes at runtime and a simple enum with a method reads more clearly.',
  ],
  javaVariants: [
    {
      name: 'Lambdas',
      note: 'A strategy interface with one method is a functional interface, so small strategies can be lambdas or method references instead of classes.',
      files: javaFiles(
        import.meta.glob('./files/variants/lambdas/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/lambdas',
      ),
    },
  ],
  related: ['lld.parking-lot', 'rule.switch-on-type'],
  interviewQs: [
    'How is Strategy different from State? Both delegate to an interface.',
    'Who should choose the strategy: the context, the caller, or a factory? What are the trade-offs?',
    'In the parking lot, how would you add a weekend pricing rule without touching existing classes?',
  ],
  refactor: {
    title: 'Replace the plan switch with FeeStrategy',
    prompt:
      'Checkout.total() switches on the plan name, so every new pricing plan edits Checkout. Add a FeeStrategy interface with one implementation per plan (HourlyFee, FlatFee, FirstHourFree), give Checkout a FeeStrategy field instead of the plan name, and let Checkout.forPlan() look the strategy up. Keep the tests green.',
    hints: [
      'Each case of the switch becomes the body of one feeFor(hours) method.',
      'forPlan() can look plans up in a Map<String, FeeStrategy> instead of switching.',
      'FirstHourFree can wrap another strategy for the hours after the first.',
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
    checks: ['rule.switch-on-type', 'pattern:strategy'],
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
