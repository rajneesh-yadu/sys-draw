import { defineQuiz, javaFiles } from '../../kit';

export const compositionOverInheritance = defineQuiz({
  id: 'quiz.composition-over-inheritance',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'CountingSet extends HashSet to count added elements. What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['6', '3', '9', '0'],
  answer: '6',
  explanation:
    "HashSet.addAll is implemented by calling add for each element, so every element is counted twice. The subclass depends on its parent's internals: wrap a Set (composition) instead (Effective Java item 18).",
  trace: 'trace.json',
});
