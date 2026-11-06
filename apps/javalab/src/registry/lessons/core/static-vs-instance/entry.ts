import { defineLesson, javaFiles } from '../../../kit';

export const staticVsInstance = defineLesson({
  id: 'lesson.core.static-vs-instance',
  title: 'static vs instance',
  track: 'core',
  level: 1,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'A static field belongs to the class: there is exactly one copy. An instance field belongs to each object.',
    },
    {
      step: 1,
      text: 'The first use of Ticket initialises the class: `issued = 0` runs once, before any Ticket exists.',
    },
    {
      step: 4,
      text: '`issued` now sits in the static band, outside every object.',
    },
    { step: 8, text: '`issued++` changed the one shared counter to 1.' },
    { step: 9, text: '`number` is an instance field: it is set on this object only.' },
    {
      step: 16,
      text: "The second Ticket increments the same shared counter, to 2. The first Ticket's `number` stays 1.",
    },
    {
      step: 21,
      text: 'Prints 1 2 2. Reading `Ticket.issued` through the class name makes it clear it is shared.',
    },
  ],
  predict: [
    {
      id: 'quiz.static-vs-instance-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: ['1 2 2', '1 1 2', '2 2 2', '1 2 1'],
      answer: '1 2 2',
      explanation:
        'Each Ticket copies the shared counter into its own number when it is created, so t1 keeps 1 while issued keeps growing.',
    },
    {
      id: 'quiz.static-vs-instance-02',
      kind: 'mcq',
      prompt: 'Which line would NOT compile inside a static method of Ticket?',
      options: ['issued++;', 'return number;', 'Ticket t = new Ticket();', 'return issued;'],
      answer: 'return number;',
      explanation:
        'A static method has no `this`, so it cannot read an instance field without an object.',
    },
  ],
  interviewQs: [
    'Can a static method be overridden? What happens if a subclass declares the same static method (method hiding)?',
    'Why is a mutable static field (like `issued`) risky in a web server or in tests, and what would you use instead?',
    'When is a class initialised, and in what order do static fields and static blocks run?',
  ],
});
