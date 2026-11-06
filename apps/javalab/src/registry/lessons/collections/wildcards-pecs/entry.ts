import { defineLesson, javaFiles } from '../../../kit';

export const wildcardsPecs = defineLesson({
  id: 'lesson.collections.wildcards-pecs',
  title: 'Wildcards and PECS (producer extends, consumer super)',
  track: 'collections',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 2,
      text: '`fill` takes `List<? super Integer>`: a consumer. It only puts Integers in, so a List of Integer, Number or Object is fine.',
    },
    {
      step: 10,
      text: '`ints` now holds three Integer objects. `List<Integer>` is not a `List<Number>`, but it is a `List<? super Integer>`.',
    },
    {
      step: 17,
      text: '`copy(dst, src)` reads from a producer (`? extends T`) and writes to a consumer (`? super T`). Here T is Integer: from List<Integer> into List<Number>.',
    },
    {
      step: 30,
      text: 'The copy is shallow: `all` holds references to the same Integer objects as `ints`, no new numbers were made.',
    },
    {
      step: 31,
      text: 'The same method copies Doubles into the same List<Number>: T is Double this time. One signature, flexible callers.',
    },
    {
      step: 52,
      text: '`total` takes `List<? extends Number>`: a producer. It only reads, and everything it reads is at least a Number, so `doubleValue()` is safe.',
    },
    {
      step: 67,
      text: 'The same `total` sums a List<Double>. You could not add to `amounts` here: the compiler does not know which subtype the list really holds.',
    },
    {
      step: 80,
      text: '`fill(objects, 2)` worked too: a List<Object> can consume Integers. Producer extends, consumer super.',
    },
  ],
  predict: [
    {
      id: 'quiz.wildcards-pecs-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        '6.0 6.5\n[1, 2, 3, 2.5, 4.0] [1, 2]',
        '6 6.5\n[1, 2, 3, 2.5, 4.0] [1, 2]',
        '6.0 6.5\n[1, 2, 3] [1, 2]',
        '6.0 6.5\n[2.5, 4.0, 1, 2, 3] [1, 2]',
      ],
      answer: '6.0 6.5\n[1, 2, 3, 2.5, 4.0] [1, 2]',
      explanation:
        'total returns a double, so 6 prints as 6.0. all received the Integers first, then the Doubles.',
    },
    {
      id: 'quiz.wildcards-pecs-02',
      kind: 'mcq',
      prompt: 'Inside `total(List<? extends Number> amounts)`, which line compiles?',
      options: [
        '`amounts.add(1);`',
        '`amounts.add(Double.valueOf(1));`',
        '`Number n = amounts.get(0);`',
        '`Integer i = amounts.get(0);`',
      ],
      answer: '`Number n = amounts.get(0);`',
      explanation:
        'An `? extends Number` list may be a List<Double> or a List<Integer>, so nothing (except null) can be added, and reads are only known to be Numbers.',
    },
  ],
  interviewQs: [
    'Explain PECS with `Collections.copy(List<? super T> dest, List<? extends T> src)`.',
    'Why is `List<Integer>` not a subtype of `List<Number>`, while `Integer[]` is a subtype of `Number[]`? What can go wrong with arrays?',
    'When would you use `List<?>` instead of `List<Object>`?',
  ],
});
