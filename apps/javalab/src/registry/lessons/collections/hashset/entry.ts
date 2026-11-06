import { defineLesson, javaFiles } from '../../../kit';

export const hashset = defineLesson({
  id: 'lesson.collections.hashset',
  title: 'HashSet and the equals/hashCode contract',
  track: 'collections',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 1,
      text: 'A HashSet is a HashMap underneath: each element is a key, and every value is the same shared dummy object.',
    },
    { step: 2, text: '`add("java")` put a new key, so it returned true.' },
    {
      step: 3,
      text: 'The second `add("java")` found an equal key already there and returned false: sets ignore duplicates, decided by hashCode and then equals.',
    },
    {
      step: 13,
      text: 'Adding a Point calls `Point.hashCode()` to pick the bucket. Point combines x and y with `Objects.hash`.',
    },
    {
      step: 28,
      text: '`contains(new Point(1, 2))`: a different object, but the same hash leads to the same bucket, and `equals` confirms the match. That is why found is true.',
    },
    {
      step: 41,
      text: 'Pixel overrides equals but not hashCode, so it inherits the identity hash from Object: two equal pixels get different hash codes.',
    },
    {
      step: 49,
      text: '`contains` looked in a different bucket and never even called `equals`: lost is false although an equal Pixel is in the set. Always override both, or use a record.',
    },
  ],
  predict: [
    {
      id: 'quiz.hashset-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'true false 2\ntrue false',
        'true true 3\ntrue true',
        'true false 2\ntrue true',
        'true false 3\nfalse false',
      ],
      answer: 'true false 2\ntrue false',
      explanation:
        'The duplicate "java" is rejected (2 tags). Point has a matching hashCode so the lookup works; Pixel has only equals, so the lookup misses.',
    },
    {
      id: 'quiz.hashset-02',
      kind: 'mcq',
      prompt: 'Which change makes `lost` true?',
      options: [
        'Make Pixel fields public',
        'Override hashCode in Pixel consistently with equals',
        'Use a TreeSet without changing Pixel',
        'Call pixels.add twice',
      ],
      answer: 'Override hashCode in Pixel consistently with equals',
      explanation:
        'Equal objects must return equal hash codes so they land in the same bucket. A TreeSet would need Pixel to be Comparable (or a Comparator).',
    },
  ],
  interviewQs: [
    'State the equals/hashCode contract. Which half does a HashSet rely on first?',
    'How is HashSet implemented, and what is stored as the value?',
    'Why are records safe as HashSet elements while mutable classes can be dangerous?',
  ],
});
