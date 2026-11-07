import { defineQuiz, javaFiles } from '../../kit';

export const finalStringFolding = defineQuiz({
  id: 'quiz.final-string-folding',
  kind: 'predict-output',
  lesson: 'lesson.core.string-pool',
  prompt: 'Only `part` changed: it is now final. What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['false', 'true'],
  answer: 'true',
  explanation:
    'A final local initialised with a constant is itself a compile-time constant, so part + "lo" is folded into the literal "hello" and shares the pooled object.',
  trace: 'trace.json',
});
