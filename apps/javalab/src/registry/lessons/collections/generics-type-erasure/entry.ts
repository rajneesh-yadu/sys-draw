import { defineLesson, javaFiles } from '../../../kit';

export const genericsTypeErasure = defineLesson({
  id: 'lesson.collections.generics-type-erasure',
  title: 'Generics and type erasure',
  track: 'collections',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 4,
      text: '`names` and `scores` are both plain `java.util.ArrayList` objects on the heap. The `<String>` and `<Integer>` exist only for the compiler.',
    },
    {
      step: 5,
      text: 'So `names.getClass() == scores.getClass()` is true: at run time there is one ArrayList class, with an `Object[]` inside.',
    },
    {
      step: 12,
      text: 'Box<T> compiles to a Box with an `Object` field. The heap shows a Box holding a String, but nothing records that T was String.',
    },
    {
      step: 17,
      text: '`String label = parcel.get()` works because the compiler inserted a hidden cast `(String)` at the call site, not inside Box.',
    },
    {
      step: 19,
      text: 'Through the raw type, an Integer went into `List<String>`: heap pollution. Nothing checked it, because at run time there is nothing to check against.',
    },
    {
      step: 20,
      text: 'Reading it into an `Object` needs no cast, so it works: the element really is an Integer.',
    },
    {
      step: 22,
      text: "Assigning it to a `String` runs the compiler's hidden cast, and that is where it fails: a ClassCastException far away from the line that caused it.",
    },
  ],
  predict: [
    {
      id: 'quiz.generics-type-erasure-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'true\nbooks Integer\nClassCastException',
        'false\nbooks Integer\nClassCastException',
        'true\nbooks String\n7',
        'true\nbooks Integer\n7',
      ],
      answer: 'true\nbooks Integer\nClassCastException',
      explanation:
        'Both lists share one runtime class. The raw add smuggles in an Integer; only the cast hidden in `String broken = names.get(1)` notices.',
    },
    {
      id: 'quiz.generics-type-erasure-02',
      kind: 'mcq',
      prompt: 'Which of these does NOT compile because of type erasure?',
      options: [
        '`List<String> l = new ArrayList<>();`',
        '`if (obj instanceof List<String>) { … }`',
        '`<T extends Comparable<T>> T max(List<T> l)`',
        '`Box<Integer> b = new Box<>(1);`',
      ],
      answer: '`if (obj instanceof List<String>) { … }`',
      explanation:
        'The runtime cannot tell a List<String> from a List<Integer>, so instanceof only accepts List or List<?>.',
    },
  ],
  interviewQs: [
    'What is type erasure, and why did Java choose it?',
    "Why can't you write `new T()` or `new T[10]` in a generic class? What are the workarounds?",
    'What is heap pollution, and what does @SafeVarargs promise?',
  ],
});
