import { definePattern, javaFiles } from '../../kit';

export const builder = definePattern({
  id: 'pattern.builder',
  name: 'Builder',
  category: 'creational',

  intent:
    'Construct a complex object step by step through named methods, then create it in one validated, usually immutable, piece.',
  problem:
    'An HTTP request has a method and URL plus many optional parts: headers, timeout, body, retries. Constructors with six parameters (or one per combination) are unreadable at the call site, easy to get in the wrong order, and a half-set mutable object can leak before it is valid.',
  roles: [
    {
      name: 'Builder',
      responsibility:
        'Collects the parts with fluent, named methods and validates them in build() (HttpRequest.Builder).',
    },
    {
      name: 'Product',
      responsibility: 'The finished, immutable object, created only by the builder (HttpRequest).',
    },
    {
      name: 'Director',
      responsibility:
        'Optional: knows a common sequence of steps; in Java it is usually a static factory such as HttpRequest.get(url).',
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
    'Four or more constructor parameters, especially several optional ones or several of the same type.',
    'The object should be immutable but is assembled over several steps.',
    'Invariants span fields (a POST needs a body, a timeout must be positive) and must be checked before the object exists.',
  ],
  whenNotToUse: [
    'Two or three required fields: a constructor or a record is clearer.',
    'The object is a mutable bean that is meant to be changed later anyway.',
    'A record with a compact constructor already validates and the call sites read fine.',
  ],
  javaVariants: [
    {
      name: 'Record with a builder',
      note: 'The record holds the immutable data and validates in its compact constructor; a nested builder adds defaults and named steps. Lombok @Builder generates the same.',
      files: javaFiles(
        import.meta.glob('./files/variants/record-builder/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/record-builder',
      ),
    },
    {
      name: 'Step builder',
      note: 'Each required step returns an interface offering only the next step, so a missing required field is a compile error. More types, stronger guarantees.',
      files: javaFiles(
        import.meta.glob('./files/variants/step-builder/**/*.java', {
          query: '?raw',
          import: 'default',
          eager: true,
        }),
        'files/variants/step-builder',
      ),
    },
  ],
  related: ['pattern.factory-method', 'pattern.prototype', 'rule.public-mutable-field'],
  interviewQs: [
    'Why is a builder better than telescoping constructors or JavaBeans setters? What does each give up?',
    'Where do you validate in a builder: in each step or in build()? Why?',
    'How does StringBuilder relate to the Builder pattern, and how does Lombok @Builder or a record change the trade-off?',
  ],
  refactor: {
    title: 'Replace telescoping constructors with a builder',
    prompt:
      'Email has three public constructors and the last one takes four Strings and a boolean in a row. Give Email a nested static Builder (Email.to(address) starts one; subject, body, cc, urgent; build() checks the subject), make every Email constructor private, and update Emails to use it. Keep the tests green.',
    hints: [
      'The private Email(Builder b) constructor copies the builder fields into final fields.',
      'Defaults ("" for body and cc, urgent false) live in the builder fields.',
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
    checks: ['pattern:builder'],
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
