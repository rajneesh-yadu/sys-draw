import { definePattern, javaFiles } from '../../kit';

export const decorator = definePattern({
  id: 'pattern.decorator',
  name: 'Decorator',
  category: 'structural',

  intent:
    'Add behaviour to an object by wrapping it in another object with the same interface, so features stack at runtime instead of multiplying subclasses.',
  problem:
    'An HTTP client sometimes needs retries, sometimes logging, sometimes caching, in any combination. Subclasses (RetryingLoggingClient, CachingLoggingClient, ...) multiply with every feature, fix the order at compile time, and can only extend one concrete client.',
  roles: [
    { name: 'Component', responsibility: 'The interface both sides share (HttpClient).' },
    {
      name: 'ConcreteComponent',
      responsibility: 'The object doing the real work (FlakyNetwork, standing in for the network).',
    },
    {
      name: 'Decorator',
      responsibility:
        'Implements Component, holds a Component passed in, forwards to it and adds one behaviour (RetryingClient, LoggingClient).',
    },
    {
      name: 'Client',
      responsibility: 'Builds the stack once and then sees only a Component (Main).',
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
    'Optional, combinable features around one interface: retries, logging, metrics, caching, compression, auth headers.',
    'You need to choose the features or their order at runtime or in configuration.',
    'The class you want to extend is final or comes from a library. java.io streams (BufferedInputStream around FileInputStream) are the classic JDK example.',
  ],
  whenNotToUse: [
    'There is one fixed extra behaviour: put it in the class or a single subclass.',
    'Code depends on the concrete type or object identity: a wrapper is a different object, and instanceof or equals can surprise.',
    'Many small wrappers make stack traces and debugging hard; a cross-cutting framework feature (AOP, interceptors) may fit better.',
  ],
  javaVariants: [
    {
      name: 'Functional decorators',
      note: 'Decorators as UnaryOperator<HttpClient> composed with andThen: the order lives in one expression and a new feature is a lambda, not a class. Works when the interface has one method.',
      files: javaFiles(
        import.meta.glob('./files/variants/functional/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/functional',
      ),
    },
    {
      name: 'Forwarding base class',
      note: 'An abstract class that forwards every method (Guava Forwarding* style), so each decorator overrides only what it changes. Pays off when the interface has many methods.',
      files: javaFiles(
        import.meta.glob('./files/variants/forwarding-base/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/forwarding-base',
      ),
    },
  ],
  related: [
    'pattern.proxy',
    'pattern.composite',
    'pattern.adapter',
    'pattern.strategy',
    'rule.inheritance-for-reuse',
  ],
  interviewQs: [
    'Decorator vs Proxy: the code looks the same. How do you tell them apart?',
    'Decorator vs inheritance: why does wrapping scale better when features combine?',
    'Does the order of decorators matter? Give an example with retry and caching where it does.',
    'Where does the JDK use Decorator? (java.io streams, Collections.unmodifiableList)',
  ],
  refactor: {
    title: 'Turn the client subclasses into decorators',
    prompt:
      'Caching and logging are added by inheritance (CachingClient extends NetworkClient, LoggingCachingClient extends CachingClient), so each combination needs a new class and nothing but a NetworkClient can be cached. Make CachingClient(HttpClient inner) and LoggingClient(HttpClient inner, List<String> log) implement HttpClient and wrap the client passed in, delete LoggingCachingClient, and stack them in Clients.cachedAndLogged(). Keep the tests green.',
    hints: [
      'Replace each `super.get(url)` with `inner.get(url)`.',
      'Clients.cachedAndLogged() becomes `new LoggingClient(new CachingClient(new NetworkClient()), log)`.',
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
    checks: ['pattern:decorator'],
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
