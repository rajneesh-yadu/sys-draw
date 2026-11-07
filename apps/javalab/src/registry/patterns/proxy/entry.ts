import { definePattern, javaFiles } from '../../kit';

export const proxy = definePattern({
  id: 'pattern.proxy',
  name: 'Proxy',
  category: 'structural',

  intent:
    'Stand in for another object behind the same interface, to control access to it: cache, delay, guard or count its calls.',
  problem:
    'Product lookups go over the network and the same SKUs are asked for again and again. Adding caching inside the remote client mixes two jobs; adding it at every call site repeats it. Callers should keep using the same ProductCatalog interface and not know a cache exists.',
  roles: [
    {
      name: 'Subject',
      responsibility: 'The interface shared by proxy and real object (ProductCatalog).',
    },
    {
      name: 'RealSubject',
      responsibility: 'The object doing the expensive or sensitive work (RemoteCatalog).',
    },
    {
      name: 'Proxy',
      responsibility:
        'Implements Subject, holds or creates the real subject and decides when to call it (CachingCatalogProxy).',
    },
    { name: 'Client', responsibility: 'Uses the Subject, unaware of the proxy (Main).' },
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
    'Caching proxy: repeated expensive calls with the same answer.',
    'Virtual proxy: create an expensive object only when first used (lazy loading).',
    'Protection proxy: check permissions before the real call. Remote proxy: make a network service look like a local object (RMI stubs, gRPC clients).',
    'Cross-cutting concerns applied by frameworks with dynamic proxies (transactions, retries, metrics).',
  ],
  whenNotToUse: [
    'The real object is cheap and needs no control: the proxy is pure indirection.',
    'Callers need fresh data and a caching proxy hides staleness: make the trade-off explicit (TTL, invalidation).',
    'Self-invocation matters: with framework proxies, a call from inside the real object to itself skips the proxy (the classic @Transactional surprise).',
  ],
  javaVariants: [
    {
      name: 'Virtual (lazy) proxy',
      note: 'Creates the real object on first use from a Supplier. Hibernate lazy-loaded associations and Spring @Lazy work like this.',
      files: javaFiles(
        import.meta.glob('./files/variants/virtual-proxy/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/virtual-proxy',
      ),
    },
    {
      name: 'JDK dynamic proxy',
      note: 'java.lang.reflect.Proxy with an InvocationHandler proxies any interface at runtime, without a class per proxy. This is how Spring AOP, Mockito and Retrofit work.',
      files: javaFiles(
        import.meta.glob('./files/variants/dynamic-proxy/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/dynamic-proxy',
      ),
    },
  ],
  related: ['pattern.decorator', 'pattern.adapter', 'pattern.facade'],
  interviewQs: [
    'Proxy vs Decorator: same structure. What is different in intent and in who creates the wrapped object?',
    'How does Spring implement @Transactional, and why does calling a @Transactional method from the same class not start a transaction?',
    'Name four kinds of proxy and an example of each.',
  ],
  refactor: {
    title: 'Move access control into a protection proxy',
    prompt:
      'ReportStore both reads reports and checks who may read them. Add a SecuredReports(Reports target, Set<String> admins) that implements Reports, throws SecurityException for non-admins and forwards everyone else to the target. ReportStore only reads (no admins field), and ReportsModule.create() wraps it. Keep the tests green.',
    hints: [
      'The access check moves from ReportStore.open() to SecuredReports.open() unchanged.',
      'Callers keep using the Reports interface, so nothing else changes.',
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
