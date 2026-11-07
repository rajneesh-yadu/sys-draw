import { definePattern, javaFiles } from '../../kit';

export const abstractFactory = definePattern({
  id: 'pattern.abstract-factory',
  name: 'Abstract Factory',
  category: 'creational',

  intent:
    'Create families of related objects through one interface, so the client always gets parts that belong together without naming their classes.',
  problem:
    'An upload pipeline needs a blob store and a message queue. In production both are AWS; on a laptop both are local. If the pipeline picks each one with its own `if (env == aws)`, the checks can drift apart (S3 with an in-memory queue), and every new environment edits every check.',
  roles: [
    {
      name: 'AbstractFactory',
      responsibility: 'One create method per product of the family (CloudKit).',
    },
    {
      name: 'ConcreteFactory',
      responsibility: 'Creates one matching family (AwsKit, LocalKit).',
    },
    {
      name: 'AbstractProduct',
      responsibility: 'The interface of each part (BlobStore, MessageQueue).',
    },
    {
      name: 'ConcreteProduct',
      responsibility: 'A part of one family (S3Store and SqsQueue; DiskStore and InMemoryQueue).',
    },
    {
      name: 'Client',
      responsibility:
        'Uses only the interfaces and gets its parts from the factory (UploadPipeline).',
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
    'Several objects must vary together (cloud provider, database vendor, UI toolkit, test doubles vs real).',
    'You want to swap the whole family in one place, usually at startup.',
    'The client must not depend on any concrete class of any family.',
  ],
  whenNotToUse: [
    'Only one object varies: a single factory or plain injection is enough.',
    'Families need new products often: every new product type adds a method to the interface and to every factory.',
    'A DI container already wires the environment-specific beans (Spring profiles): the container is your abstract factory.',
  ],
  javaVariants: [
    {
      name: 'Enum of kits',
      note: 'Each enum constant implements the factory interface, and Environment.valueOf(config) picks the family. Compact when the families are fixed.',
      files: javaFiles(
        import.meta.glob('./files/variants/enum-kits/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/enum-kits',
      ),
    },
    {
      name: 'Record of suppliers',
      note: 'A family as a value: a record holding one Supplier per product (constructor references). No class per family; easy to build a test kit inline.',
      files: javaFiles(
        import.meta.glob('./files/variants/record-of-suppliers/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/record-of-suppliers',
      ),
    },
  ],
  related: ['pattern.factory-method', 'pattern.singleton', 'rule.new-in-high-level'],
  interviewQs: [
    'How is Abstract Factory different from Factory Method? Can one be built from the other?',
    'What happens to an Abstract Factory when the family gains a new product type? How would you limit the change?',
    'How do Spring profiles or a DI container replace a hand-written abstract factory?',
  ],
  refactor: {
    title: 'Group the cloud parts into a CloudKit',
    prompt:
      'UploadPipeline picks its BlobStore and its MessageQueue with two separate if-else checks that must always agree. Add a CloudKit interface with createBlobStore() and createQueue(), an AwsKit and a LocalKit, and an UploadPipeline(CloudKit) constructor. The old UploadPipeline(String env) constructor can stay as a shortcut that picks a kit. Keep the tests green.',
    hints: [
      'The two checks collapse into one: which kit to use.',
      'UploadPipeline(String env) can call `this(env.equals("aws") ? new AwsKit() : new LocalKit())`.',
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
