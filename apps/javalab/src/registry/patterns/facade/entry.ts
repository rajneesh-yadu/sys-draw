import { definePattern, javaFiles } from '../../kit';

export const facade = definePattern({
  id: 'pattern.facade',
  name: 'Facade',
  category: 'structural',

  intent:
    'Give a set of subsystem classes one simple entry point for a common task, so callers do not have to know the order or the parts.',
  problem:
    'Placing an order means reserving stock, charging, scheduling shipping and sending a confirmation, in that order and with an early exit when stock runs out. If every controller, job and test repeats those calls, the workflow is copied, callers depend on four classes, and changing a step means finding every copy.',
  roles: [
    {
      name: 'Facade',
      responsibility:
        'Knows which subsystems to call and in what order; offers one method per task (OrderFacade.placeOrder()).',
    },
    {
      name: 'Subsystem classes',
      responsibility:
        'Do the actual work and know nothing about the facade (Inventory, Payments, Shipping, Notifications).',
    },
    {
      name: 'Client',
      responsibility: 'Calls the facade instead of the subsystems (Main, a controller).',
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
    'A common task needs several subsystem calls in a fixed order (an application service or use case in layered architecture).',
    'You want to hide a complex library behind a small API your code owns (javax.faces, a cloud SDK).',
    'You are layering a system and want each layer to call the next through one entry point.',
  ],
  whenNotToUse: [
    'It becomes a god class that every feature adds a method to: split facades by use case.',
    "Callers really need the subsystems' flexibility: a facade is optional, do not force it.",
    'It only forwards one call to one class: that is an extra hop with no simplification.',
  ],
  javaVariants: [
    {
      name: 'Package-private subsystems',
      note: 'Make the facade the only public type of the package so other packages cannot reach around it. Java modules (module-info exports) enforce the same across a whole module.',
      files: javaFiles(
        import.meta.glob('./files/variants/package-private/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/package-private',
      ),
    },
  ],
  related: ['pattern.adapter', 'pattern.proxy', 'rule.god-class', 'rule.new-in-high-level'],
  interviewQs: [
    'Facade vs Adapter: both wrap other code. What is the difference in intent?',
    'How do you stop a facade from turning into a god class?',
    'In a layered or hexagonal design, what plays the role of the facade?',
  ],
  refactor: {
    title: 'Move the checkout workflow into an OrderFacade',
    prompt:
      'CheckoutController calls Inventory, Payments, Shipping and Notifications itself, step by step. Move that workflow into an OrderFacade with `placeOrder(customer, sku, paise, address)`, give CheckoutController a single OrderFacade field, and update Shop.controller() to wire it. Keep the tests green.',
    hints: [
      'The body of checkout() moves into placeOrder() unchanged.',
      'The controller keeps its job (handling the request) and delegates the workflow.',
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
