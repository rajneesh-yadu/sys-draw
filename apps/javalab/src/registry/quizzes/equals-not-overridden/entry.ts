import { defineQuiz, javaFiles } from '../../kit';

export const equalsNotOverridden = defineQuiz({
  id: 'quiz.equals-not-overridden',
  kind: 'predict-output',
  lesson: 'lesson.core.equals-vs-identity',
  prompt: 'Point does not override equals. What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['true\ntrue', 'false\ntrue', 'true\nfalse', 'false\nfalse'],
  answer: 'false\ntrue',
  explanation:
    'contains uses equals. Without an override, Object.equals is ==, so only the very same object is found. A record Point(int x, int y) would print true twice.',
  trace: 'trace.json',
});
