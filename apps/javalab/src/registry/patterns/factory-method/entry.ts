import { definePattern, javaFiles } from '../../kit';

export const factoryMethod = definePattern({
  id: 'pattern.factory-method',
  name: 'Factory Method',
  category: 'creational',

  intent:
    'Let a class run a fixed workflow while its subclasses decide which concrete object the workflow uses, through an overridable creation method.',
  problem:
    'A report job always does the same thing: fetch rows, export them, name the file. Only the export format changes. Writing `if (format == csv) new CsvExporter() else ...` inside the job means every new format edits the job, and the job depends on every exporter class.',
  roles: [
    { name: 'Product', responsibility: 'The interface of what gets created (Exporter).' },
    { name: 'ConcreteProduct', responsibility: 'One implementation (CsvExporter, JsonExporter).' },
    {
      name: 'Creator',
      responsibility:
        'Runs the workflow and declares the abstract factory method it calls (ReportJob.createExporter()).',
    },
    {
      name: 'ConcreteCreator',
      responsibility: 'Overrides the factory method to return one ConcreteProduct (CsvReportJob).',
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
    'A base class owns a workflow but one collaborator varies by subclass (frameworks: a test runner creating its reporter, a parser creating its nodes).',
    'You want subclasses, not callers, to choose the concrete type.',
    'Creation needs a hook that tests can override to return a fake.',
  ],
  whenNotToUse: [
    'The only reason for the subclass is to pick the product: passing the product (or a Supplier) into the constructor is less code and composes better.',
    'There is one product type and no sign of a second.',
    'Callers choose the type at runtime from a string or config: that is a simple (static) factory, not a class hierarchy.',
  ],
  javaVariants: [
    {
      name: 'Static factory method',
      note: 'A named static method such as Exporter.of("csv"), List.of(...) or Integer.valueOf(...). Not GoF Factory Method, but what most Java code means by "factory". Can cache, return subtypes and have a descriptive name.',
      files: javaFiles(
        import.meta.glob('./files/variants/static-factory/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/static-factory',
      ),
    },
    {
      name: 'Registry of suppliers',
      note: 'Map a key to a Supplier (often a constructor reference like CsvExporter::new). New types register themselves instead of editing a switch.',
      files: javaFiles(
        import.meta.glob('./files/variants/supplier-registry/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/supplier-registry',
      ),
    },
  ],
  related: [
    'pattern.abstract-factory',
    'pattern.strategy',
    'pattern.builder',
    'rule.switch-on-type',
  ],
  interviewQs: [
    'What is the difference between Factory Method, Abstract Factory and a static factory method?',
    'Factory Method relies on inheritance. How would you get the same flexibility with composition?',
    'In the parking lot, where would a VehicleFactory or SpotFactory earn its place, and where would it be ceremony?',
  ],
  refactor: {
    title: 'Replace the channel if-else with a factory method',
    prompt:
      'Notifier.notify() decides with an if-else which Channel to build. Make Notifier abstract with a `protected abstract Channel createChannel()`, keep notify() in Notifier, and add EmailNotifier and SmsNotifier that each return their channel. Notifications.forKind() picks the subclass. Keep the tests green.',
    hints: [
      'notify() becomes: `Channel channel = createChannel();` then the same deliver call.',
      'The kind field is no longer needed: the subclass is the choice.',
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
    checks: ['pattern:factory'],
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
