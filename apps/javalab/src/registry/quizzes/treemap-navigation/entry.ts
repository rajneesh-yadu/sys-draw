import { defineQuiz, javaFiles } from '../../kit';

export const treemapNavigation = defineQuiz({
  id: 'quiz.treemap-navigation',
  kind: 'predict-output',
  lesson: 'lesson.collections.treemap',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    '1h\n180\n{0=free}',
    '1h\n180\n{0=free, 60=1h}',
    '1h\n60\n{0=free}',
    '3h\n60\n{0=free, 60=1h}',
  ],
  answer: '1h\n180\n{0=free}',
  explanation:
    'floorEntry finds the greatest key <= 90 (60). ceilingKey finds the least key >= 61 (180). headMap(60) is exclusive of 60.',
  trace: 'trace.json',
});
