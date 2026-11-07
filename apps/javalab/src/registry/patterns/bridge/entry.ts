import { definePattern, javaFiles } from '../../kit';

export const bridge = definePattern({
  id: 'pattern.bridge',
  name: 'Bridge',
  category: 'structural',

  intent:
    'Split a class that varies in two independent ways into two hierarchies, the abstraction and the implementation, joined by a reference, so each can grow on its own.',
  problem:
    'Alerts come in kinds (outage, reminder, deploy) and go out through channels (Slack, email, SMS). One subclass per combination means kinds × channels classes: adding PagerDuty means writing a new class for every alert kind, and the channel code is copied across them.',
  roles: [
    {
      name: 'Abstraction',
      responsibility: 'The high-level side; holds a reference to an Implementor (Alert).',
    },
    {
      name: 'RefinedAbstraction',
      responsibility: 'A variant of the abstraction (OutageAlert, ReminderAlert).',
    },
    {
      name: 'Implementor',
      responsibility: 'The low-level interface the abstraction is built on (Channel).',
    },
    {
      name: 'ConcreteImplementor',
      responsibility: 'One platform-specific implementation (SlackChannel, EmailChannel).',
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
    'A class hierarchy is growing in two directions at once (shape of the thing × where it runs or renders).',
    'You want to pick or switch the implementation at runtime, per object.',
    'Implementations should be reusable by every abstraction: JDBC drivers under the DriverManager API, logging backends under SLF4J.',
  ],
  whenNotToUse: [
    'Only one dimension varies: a single interface (Strategy) is enough.',
    'There is one implementation and no second in sight: the extra hierarchy is speculative.',
    'You are joining two existing incompatible interfaces after the fact: that is an Adapter. Bridge is designed up front.',
  ],
  javaVariants: [
    {
      name: 'Lambda implementors',
      note: 'When the implementor interface has one method, implementations can be lambdas: a webhook channel or a test recorder needs no class.',
      files: javaFiles(
        import.meta.glob('./files/variants/lambda-channel/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/lambda-channel',
      ),
    },
    {
      name: 'Sealed abstraction',
      note: 'Java 17+: seal the abstraction side so the alert kinds are a closed set the compiler knows, while channels stay open for new implementations.',
      files: javaFiles(
        import.meta.glob('./files/variants/sealed-alerts/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/sealed-alerts',
      ),
    },
  ],
  related: [
    'pattern.adapter',
    'pattern.strategy',
    'pattern.abstract-factory',
    'rule.inheritance-for-reuse',
  ],
  interviewQs: [
    'Bridge and Strategy both hold an interface reference. What makes something a Bridge?',
    'How do Bridge and Adapter differ in when they are introduced?',
    'Where does the JDK or a common library use Bridge (JDBC, SLF4J)? Which side is which?',
  ],
  refactor: {
    title: 'Break the alert class explosion with a bridge',
    prompt:
      'There is one Alert subclass per alert kind and channel (SlackOutageAlert, EmailOutageAlert, SlackReminderAlert, EmailReminderAlert), and the channel formatting is copied in each. Add a Channel interface with SlackChannel and EmailChannel, give Alert a Channel field set in its constructor, keep one subclass per kind (OutageAlert, ReminderAlert), and delete the four combination classes. Alerts.outage()/reminder() wire them. Keep the tests green.',
    hints: [
      'Channel.send(title, body) holds the part that differed per channel.',
      'Two kinds × two channels becomes 2 + 2 classes, and a third channel is one new class.',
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
