import { defineQuiz, javaFiles } from '../../kit';

export const swallowedException = defineQuiz({
  id: 'quiz.swallowed-exception',
  kind: 'predict-output',
  lesson: 'lesson.core.checked-vs-unchecked',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['It throws NumberFormatException', '8080\n0', '8080\n0\n0', '8080\n80\n0'],
  answer: '8080\n0\n0',
  explanation:
    'catch (Exception e) turns every problem, including a null bug, into port 0, and nobody hears about it. Catch NumberFormatException only, and report what failed.',
  trace: 'trace.json',
});
