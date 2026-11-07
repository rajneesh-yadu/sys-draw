import { defineQuiz, javaFiles } from '../../kit';

export const collectorsGrouping = defineQuiz({
  id: 'quiz.collectors-grouping',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['{us=5, eu=17}', '{eu=2, us=1}', '{eu=[10, 7], us=[5]}', '{eu=17, us=5}'],
  answer: '{eu=17, us=5}',
  explanation:
    'groupingBy with a map factory (TreeMap::new, so keys are sorted) and a downstream collector that sums each group.',
  trace: 'trace.json',
});
