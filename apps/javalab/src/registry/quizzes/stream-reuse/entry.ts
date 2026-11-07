import { defineQuiz, javaFiles } from '../../kit';

export const streamReuse = defineQuiz({
  id: 'quiz.stream-reuse',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['12', '12\nalready used', '21\nalready used', '12\n6'],
  answer: '12\nalready used',
  explanation:
    'A stream can be consumed once. The second terminal operation throws IllegalStateException ("stream has already been operated upon or closed"). Keep a Supplier<IntStream> if you need it twice.',
  trace: 'trace.json',
});
