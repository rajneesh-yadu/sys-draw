import { definePattern, javaFiles } from '../../kit';

export const adapter = definePattern({
  id: 'pattern.adapter',
  name: 'Adapter',
  category: 'structural',

  intent:
    'Let a class with an incompatible interface work with your code by wrapping it in an object that implements the interface your code expects.',
  problem:
    'Checkout wants `charge(orderId, paise)` returning a readable result. The payment vendor SDK offers `makePayment(reference, rupees)` returning a status code, and you cannot change it. Calling the SDK directly spreads unit conversion and status-code checks through checkout and ties it to one vendor.',
  roles: [
    { name: 'Target', responsibility: 'The interface your code wants (PaymentGateway).' },
    {
      name: 'Adaptee',
      responsibility: 'The existing class with the wrong interface (LegacyPayClient).',
    },
    {
      name: 'Adapter',
      responsibility:
        'Implements Target and translates each call to the Adaptee: units, names, error codes (LegacyPayAdapter).',
    },
    { name: 'Client', responsibility: 'Works only with Target (Checkout).' },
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
    'Integrating a third-party SDK or legacy class you cannot change (the anti-corruption layer of DDD).',
    'You want to switch vendors later: each vendor gets an adapter behind the same interface.',
    'Tests need a fake in place of the external system.',
  ],
  whenNotToUse: [
    'You own both sides: change the interface instead of adding a translation layer.',
    'The interfaces already match apart from a name: a method reference or one call is enough.',
    'The adapter starts adding behaviour (retries, caching): that is a Decorator or Proxy, keep the jobs separate.',
  ],
  javaVariants: [
    {
      name: 'Class adapter',
      note: 'Extends the adaptee and implements the target. Saves one object but is tied to one concrete class, exposes the adaptee API too, and uses up the one superclass Java allows.',
      files: javaFiles(
        import.meta.glob('./files/variants/class-adapter/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/class-adapter',
      ),
    },
    {
      name: 'Lambda adapter',
      note: 'When the target is a functional interface, a lambda can be the adapter. java.util.Arrays.asList and InputStreamReader are adapters in the JDK.',
      files: javaFiles(
        import.meta.glob('./files/variants/lambda-adapter/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/lambda-adapter',
      ),
    },
  ],
  related: ['pattern.facade', 'pattern.decorator', 'pattern.proxy', 'pattern.bridge'],
  interviewQs: [
    "Adapter, Decorator, Proxy and Facade all wrap something. What is different about each one's intent?",
    'Object adapter vs class adapter in Java: which would you pick and why?',
    'How would you integrate two payment providers with different APIs so checkout does not change when you add a third?',
  ],
  refactor: {
    title: 'Put the payment SDK behind an adapter',
    prompt:
      'Checkout calls LegacyPayClient directly, so rupee conversion and status codes live in checkout. Add a PaymentGateway interface (`String charge(String orderId, long paise)`) and a LegacyPayAdapter that implements it by wrapping a LegacyPayClient. Checkout keeps only a PaymentGateway field, with a constructor that takes one (a no-argument constructor can wire the legacy adapter). Keep the tests green.',
    hints: [
      'Move the body of Checkout.pay() into LegacyPayAdapter.charge().',
      'The no-argument constructor can call `this(new LegacyPayAdapter(new LegacyPayClient()))`.',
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
