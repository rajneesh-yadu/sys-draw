import { defineQuiz, javaFiles } from '../../kit';

export const scopeShadowField = defineQuiz({
  id: 'quiz.scope-shadow-field',
  kind: 'predict-output',
  lesson: 'lesson.core.stack-vs-heap',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['7', '2', '6', '1'],
  answer: '7',
  explanation:
    'The parameter count (on the stack) shadows the field. count++ makes the parameter 6; this.count names the field on the heap: 1 + 6 = 7.',
  trace: 'trace.json',
});
