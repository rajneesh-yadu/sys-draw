import { defineQuiz, javaFiles } from '../../kit';

export const erasureRawHeapPollution = defineQuiz({
  id: 'quiz.erasure-raw-heap-pollution',
  kind: 'predict-output',
  lesson: 'lesson.collections.generics-type-erasure',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['0\nClassCastException', '1\n42', '1\nClassCastException', 'It throws at raw.add(42)'],
  answer: '1\nClassCastException',
  explanation:
    'Through the raw type the Integer goes in unchecked (heap pollution). The failure appears later, at the cast the compiler inserted for String first = names.get(0).',
  trace: 'trace.json',
});
