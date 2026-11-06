import { defineLesson, javaFiles } from '../../../kit';

export const equalsVsIdentity = defineLesson({
  id: 'lesson.core.equals-vs-identity',
  title: '== vs equals',
  track: 'core',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'On references, `==` asks "is this the same object?". `equals` asks "do these mean the same value?", and each class decides what that means.',
    },
    { step: 7, text: '`a` points at a Book with ISBN 978-0134685991.' },
    {
      step: 14,
      text: '`b` is a second Book with the same ISBN: two objects with equal contents.',
    },
    { step: 15, text: '`c = a` copied the reference: `c` and `a` point at the same Book.' },
    {
      step: 16,
      text: '`a == b` printed false: two different objects, even though their ISBNs match.',
    },
    {
      step: 17,
      text: "`a.equals(b)` runs Book's own equals. Without the override it would inherit Object.equals, which is just `==`.",
    },
    {
      step: 19,
      text: '`other instanceof Book book` checks the type and casts in one step (pattern matching, Java 16+).',
    },
    { step: 23, text: 'Same ISBN, so equals printed true.' },
    { step: 24, text: '`a == c` is true: one object, two references.' },
  ],
  predict: [
    {
      id: 'quiz.equals-vs-identity-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'false\ntrue\ntrue',
        'true\ntrue\ntrue',
        'false\nfalse\ntrue',
        'false\ntrue\nfalse',
      ],
      answer: 'false\ntrue\ntrue',
      explanation:
        'a and b are different objects (== false) with the same ISBN (equals true); c is the same object as a (== true).',
    },
    {
      id: 'quiz.equals-vs-identity-02',
      kind: 'mcq',
      prompt: 'If Book did NOT override equals, what would `a.equals(b)` print?',
      options: ['true', 'false', 'It would not compile'],
      answer: 'false',
      explanation:
        'Object.equals compares identity, exactly like ==, and a and b are two different objects.',
    },
  ],
  interviewQs: [
    'When would you use == on objects on purpose? (enums, singletons, identity maps)',
    'What does the equals contract require (reflexive, symmetric, transitive, consistent, null)?',
    "Why must you override hashCode whenever you override equals? What breaks in a HashSet if you don't?",
  ],
});
