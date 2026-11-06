import { defineLesson, javaFiles } from '../../../kit';

export const primitivesVsReferences = defineLesson({
  id: 'lesson.core.primitives-vs-references',
  title: 'Primitives vs references',
  track: 'core',
  level: 1,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'A primitive variable (`int`) holds the value itself. A reference variable (`Account`) holds an arrow to an object on the heap.',
    },
    {
      step: 2,
      text: '`int b = a` copied the number 10. `a` and `b` are two separate boxes on the stack; nothing links them.',
    },
    { step: 3, text: 'So setting `b = 20` leaves `a` at 10.' },
    {
      step: 10,
      text: '`new Account(100)` created one object on the heap. `x` does not contain it; `x` points at it.',
    },
    {
      step: 11,
      text: '`Account y = x` copied the reference, not the object: two arrows, one Account.',
    },
    {
      step: 12,
      text: 'Writing `y.balance = 50` changed the only Account there is, so `x.balance` is 50 too.',
    },
    { step: 14, text: 'Prints 10 20, then 50 50.' },
  ],
  predict: [
    {
      id: 'quiz.primitives-vs-references-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: ['10 20\n50 50', '10 20\n100 50', '20 20\n50 50', '10 10\n100 100'],
      answer: '10 20\n50 50',
      explanation:
        'Copying an int copies the number, so a stays 10. Copying a reference copies the arrow, so x and y share one Account.',
    },
    {
      id: 'quiz.primitives-vs-references-02',
      kind: 'mcq',
      prompt: 'Just before the first println, how many Account objects are on the heap?',
      options: ['0', '1', '2'],
      answer: '1',
      explanation: 'Only `new` creates objects. `y = x` makes a second reference to the same one.',
    },
  ],
  interviewQs: [
    'What are the eight primitive types in Java, and why does Java have primitives at all?',
    'What is the default value of an int field vs a local int, and of an object reference field?',
    'Two variables point to the same object and you set one of them to null. What happens to the object and to the other variable?',
  ],
});
