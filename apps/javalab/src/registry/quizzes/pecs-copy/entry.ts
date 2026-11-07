import { defineQuiz, javaFiles } from '../../kit';

export const pecsCopy = defineQuiz({
  id: 'quiz.pecs-copy',
  kind: 'predict-output',
  lesson: 'lesson.collections.wildcards-pecs',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[1.0, 2.0, 2.5]', '[2.5]', 'It does not compile', '[1, 2, 2.5]'],
  answer: '[1, 2, 2.5]',
  explanation:
    'Producer extends, consumer super: src produces Ts, dest consumes them. A List<Number> can take Integers and Doubles; each keeps its own type and toString.',
  trace: 'trace.json',
});
