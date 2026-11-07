import { defineQuiz, javaFiles } from '../../kit';

export const innerClassOuterRef = defineQuiz({
  id: 'quiz.inner-class-outer-ref',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['It does not compile', '0 100', '1 100', '2 100'],
  answer: '2 100',
  explanation:
    'An inner (non-static) class instance holds a hidden reference to its outer object, so both Clickers change the same page.count. A static nested class has no outer instance.',
  trace: 'trace.json',
});
