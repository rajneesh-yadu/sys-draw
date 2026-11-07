import { definePattern, javaFiles } from '../../kit';

export const singleton = definePattern({
  id: 'pattern.singleton',
  name: 'Singleton',
  category: 'creational',

  intent:
    'Ensure a class has exactly one instance in the JVM and give everyone one way to reach it.',
  problem:
    'Some objects stand for something there is only one of: the process-wide metrics registry, a connection pool, feature flags. If every caller does `new`, counts split across copies and state disagrees. A plain global variable works, but nothing stops a second instance and a lazy one can be created twice by two threads.',
  roles: [
    {
      name: 'Singleton',
      responsibility:
        'Private constructor, holds its only instance in a static field and hands it out (MetricsRegistry.getInstance()).',
    },
    {
      name: 'Client',
      responsibility:
        'Reaches the instance through the static accessor, never with new (Login, Checkout).',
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
    'There is truly one of the thing per JVM (a registry, a cache of expensive metadata, a hardware handle) and two would be a bug.',
    'The instance is stateless or its state is meant to be shared by the whole process.',
    'Inside a framework or DI container, "singleton scope" gives you the one-instance part without the static access.',
  ],
  whenNotToUse: [
    'You only want convenient access: a static accessor hides the dependency, so classes cannot be tested with a fake. Pass the object in (dependency injection) instead.',
    'The "one" is really one per request, tenant or test: a JVM-wide static leaks state between them.',
    'Its state is mutable and shared across threads without a reason: you have built a global variable with locking problems.',
    'In an LLD interview, "ParkingLot is a Singleton" invites the question "what about two lots?": prefer one instance created at startup and injected.',
  ],
  javaVariants: [
    {
      name: 'Holder idiom (Bill Pugh)',
      note: 'Lazy and thread-safe for free: a private static nested Holder class is initialised on first use, and the JVM runs class initialisation once. The usual choice for a lazy singleton.',
      files: javaFiles(
        import.meta.glob('./files/variants/holder/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/holder',
      ),
    },
    {
      name: 'Enum',
      note: 'An enum with one INSTANCE constant. Safe against reflection and serialization making a second instance; cannot extend a class. Effective Java calls it the best way.',
      files: javaFiles(
        import.meta.glob('./files/variants/enum/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/enum',
      ),
    },
    {
      name: 'Double-checked locking',
      note: 'Locks only while the instance is null. The field must be volatile (since Java 5) or a thread can see a half-built object. More code than the holder idiom for the same result.',
      files: javaFiles(
        import.meta.glob('./files/variants/double-checked/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/double-checked',
      ),
    },
  ],
  related: [
    'rule.unsafe-singleton',
    'rule.mutable-static-state',
    'lld.parking-lot',
    'pattern.factory-method',
  ],
  interviewQs: [
    'Write a thread-safe lazy singleton. Why does double-checked locking need volatile?',
    'How can reflection or serialization break a singleton, and how does the enum version prevent it?',
    'Why is Singleton often called an anti-pattern? How does dependency injection give you one instance without its downsides?',
    'Should ParkingLot be a Singleton? Defend your answer.',
  ],
  refactor: {
    title: 'Make the lazy FeatureFlags singleton thread-safe',
    prompt:
      'FeatureFlags.getInstance() creates the instance lazily with no synchronisation: two threads can both see null and build two FeatureFlags, each with its own flags. Make it thread-safe with the initialization-on-demand holder idiom (a private static nested Holder class with a static final INSTANCE). Keep getInstance(), isOn() and set() and keep the tests green.',
    hints: [
      'Move the instance into `private static final class Holder { static final FeatureFlags INSTANCE = new FeatureFlags(); }`.',
      'getInstance() just returns Holder.INSTANCE: no null check, no lock.',
      'Flags can be set from several threads too: a ConcurrentHashMap is a cheap fix.',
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
    checks: ['rule.unsafe-singleton', 'pattern:singleton'],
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
