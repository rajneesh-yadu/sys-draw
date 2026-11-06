import { defineLesson, javaFiles } from '../../../kit';

export const stringPool = defineLesson({
  id: 'lesson.core.string-pool',
  title: 'String immutability and the String pool',
  track: 'core',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'String literals are interned: the JVM keeps one shared copy of each literal in the String pool.',
    },
    { step: 1, text: '`a` refers to the pooled "java".' },
    {
      step: 2,
      text: '`b` uses the same literal, so it gets the same pooled object: one String, two arrows.',
    },
    {
      step: 3,
      text: '`new String("java")` always creates a new object outside the pool, even though the text is identical.',
    },
    {
      step: 4,
      text: '`c.intern()` returns the pooled copy with the same text, so `d` points at the same object as `a`.',
    },
    {
      step: 5,
      text: 'Strings are immutable: `toUpperCase()` did not change "java", it returned a new String "JAVA". `a` is untouched.',
    },
    { step: 6, text: '`a == b` compares references: same pooled object, so true.' },
    {
      step: 7,
      text: '`a == c` is false: two different objects. `a.equals(c)` would be true, which is why you compare Strings with equals.',
    },
    { step: 8, text: '`a == d` is true because intern() handed back the pooled object.' },
  ],
  predict: [
    {
      id: 'quiz.string-pool-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'true\nfalse\ntrue\njava JAVA',
        'true\ntrue\ntrue\njava JAVA',
        'true\nfalse\nfalse\njava JAVA',
        'true\nfalse\ntrue\nJAVA JAVA',
      ],
      answer: 'true\nfalse\ntrue\njava JAVA',
      explanation:
        'Literals share one pooled object; new String makes another; intern() returns the pooled one; toUpperCase returns a new String and leaves a unchanged.',
    },
    {
      id: 'quiz.string-pool-02',
      kind: 'mcq',
      prompt: 'How many String objects with the text "java" are on the heap after line 8?',
      options: ['1', '2', '3', '4'],
      answer: '2',
      explanation: 'The pooled literal (shared by a, b and d) and the one made by new String (c).',
    },
  ],
  interviewQs: [
    'Why are Strings immutable in Java? Give at least three reasons (pool, security, hashing, thread safety).',
    'How many objects does `new String("hello")` create, and when?',
    'Why use StringBuilder for building a String in a loop, and what does `s1 + s2` compile to?',
  ],
});
