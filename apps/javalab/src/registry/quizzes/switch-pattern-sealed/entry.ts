import { defineQuiz, javaFiles } from '../../kit';

export const switchPatternSealed = defineQuiz({
  id: 'quiz.switch-pattern-sealed',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'dot, rect, square 3',
    'dot, square-ish rect, square 3.0',
    'circle, rect, square 3.0',
    'It does not compile: no default case',
  ],
  answer: 'dot, square-ish rect, square 3.0',
  explanation:
    'Cases are tried in order, guards (when) refine them, and record patterns destructure. Because Shape is sealed and every subtype is covered, no default is needed.',
  trace: 'trace.json',
});
