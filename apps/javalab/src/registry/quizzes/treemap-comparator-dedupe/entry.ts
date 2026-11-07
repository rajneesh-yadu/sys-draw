import { defineQuiz, javaFiles } from '../../kit';

export const treemapComparatorDedupe = defineQuiz({
  id: 'quiz.treemap-comparator-dedupe',
  kind: 'predict-output',
  lesson: 'lesson.collections.treemap',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[fig, pear, plum]', '[fig, pear]', '[fig, plum]', '[pear, plum, fig]'],
  answer: '[fig, pear]',
  explanation:
    'Tree sets use the comparator, not equals, to decide duplicates. "plum" compares equal to "pear" (same length), so it is not added. Break ties: comparingInt(String::length).thenComparing(Comparator.naturalOrder()).',
  trace: 'trace.json',
});
