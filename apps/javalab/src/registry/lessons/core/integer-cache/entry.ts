import { defineLesson, javaFiles } from '../../../kit';

export const integerCache = defineLesson({
  id: 'lesson.core.integer-cache',
  title: 'Autoboxing and the Integer cache',
  track: 'core',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: '`Integer a = 127` is autoboxing: the compiler turns it into `Integer.valueOf(127)`, which returns an Integer object.',
    },
    {
      step: 2,
      text: 'valueOf keeps a cache of Integers from -128 to 127, so `a` and `b` point at the same cached object.',
    },
    {
      step: 4,
      text: '128 is outside the cache: each valueOf(128) made a new object, so `c` and `d` are two Integers that both hold 128.',
    },
    {
      step: 5,
      text: '`int e = c` is unboxing (`c.intValue()`): `e` is a plain number on the stack, with no arrow.',
    },
    { step: 6, text: '`a == b`: same cached object, true.' },
    { step: 7, text: '`c == d`: two different objects, false. This is the classic bug.' },
    { step: 8, text: '`c.equals(d)` compares the values, true.' },
    {
      step: 9,
      text: '`e == d` mixes int and Integer, so Java unboxes `d` and compares numbers: true. If `d` were null, this line would throw NullPointerException.',
    },
  ],
  predict: [
    {
      id: 'quiz.integer-cache-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'true\nfalse\ntrue\ntrue',
        'true\ntrue\ntrue\ntrue',
        'false\nfalse\ntrue\ntrue',
        'true\nfalse\ntrue\nfalse',
      ],
      answer: 'true\nfalse\ntrue\ntrue',
      explanation:
        '127 comes from the Integer cache (same object); 128 does not (two objects); equals compares values; int == Integer unboxes.',
    },
    {
      id: 'quiz.integer-cache-02',
      kind: 'mcq',
      prompt:
        '`Map<String, Integer> stock` has no key "pens". What does `int n = stock.get("pens");` do?',
      options: ['n is 0', 'n is -1', 'Throws NullPointerException', 'Does not compile'],
      answer: 'Throws NullPointerException',
      explanation:
        'get returns null, and unboxing null calls null.intValue(). Use getOrDefault or keep the Integer.',
    },
  ],
  interviewQs: [
    'What is the output of `Integer a = 1000, b = 1000; a == b` and why? Can the cache range be changed?',
    'Where can autoboxing hide a NullPointerException or a performance problem (e.g. Long sum in a loop)?',
    'Why does `list.remove(1)` on a List<Integer> behave differently from `list.remove(Integer.valueOf(1))`?',
  ],
});
