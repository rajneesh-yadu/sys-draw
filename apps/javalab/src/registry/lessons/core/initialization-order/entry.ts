import { defineLesson, javaFiles } from '../../../kit';

export const initializationOrder = defineLesson({
  id: 'lesson.core.initialization-order',
  title: 'Initialization order',
  track: 'core',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'Neither Base nor Child has been initialised yet. `new Child()` first triggers class initialisation.',
    },
    {
      step: 1,
      text: "Class initialisation runs the parent first: Base's static block runs before Child's.",
    },
    { step: 9, text: "Then Child's static block. Static blocks run once per class, ever." },
    {
      step: 18,
      text: 'Now the object exists with every field at its default (`size` is 0). The Child constructor begins by calling super().',
    },
    {
      step: 22,
      text: "Inside Base(): after its own implicit super() (Object), Base's instance initialiser block runs.",
    },
    { step: 27, text: 'Then the body of Base().' },
    {
      step: 34,
      text: "Back in Child: only after super() returns do Child's field initialisers run, so `size = initSize()` happens now.",
    },
    { step: 44, text: 'Last comes the body of Child().' },
    {
      step: 54,
      text: 'Second `new Child()`: no static blocks this time, because both classes are already initialised. Only the instance steps repeat.',
    },
    {
      step: 89,
      text: 'Statics once (parent, child); then for each object: parent init + constructor, child init + constructor.',
    },
  ],
  predict: [
    {
      id: 'quiz.initialization-order-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'Base-static Child-static Base-block Base() Child-field Child()\nBase-block Base() Child-field Child()',
        'Base-static Child-static Base-block Base() Child-field Child()\nBase-static Child-static Base-block Base() Child-field Child()',
        'Base-static Base-block Base() Child-static Child-field Child()\nBase-block Base() Child-field Child()',
        'Child-static Base-static Child-field Base-block Base() Child()\nChild-field Base-block Base() Child()',
      ],
      answer:
        'Base-static Child-static Base-block Base() Child-field Child()\nBase-block Base() Child-field Child()',
      explanation:
        "Static initialisation runs once, parent first. Each object then runs the parent's initialisers and constructor body before the child's field initialisers and constructor body.",
    },
    {
      id: 'quiz.initialization-order-02',
      kind: 'mcq',
      prompt:
        'Base() calls an overridable method that Child overrides to return `size`. What value does it see during `new Child()`?',
      options: ['0', '1', 'It throws NullPointerException', 'It does not compile'],
      answer: '0',
      explanation:
        "Base's constructor runs before Child's field initialisers, so `size` still has its default 0. This is why constructors should not call overridable methods.",
    },
  ],
  interviewQs: [
    'Describe the full order of initialisation for `new Child()` when both classes have static blocks, instance blocks, field initialisers and constructors.',
    'Why is calling an overridable method from a constructor dangerous?',
    'Is a class initialised when you reference `Child.class`, a `static final` constant, or create a Child[] array?',
  ],
});
