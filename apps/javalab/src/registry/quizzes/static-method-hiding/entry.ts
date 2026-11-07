import { defineQuiz, javaFiles } from '../../kit';

export const staticMethodHiding = defineQuiz({
  id: 'quiz.static-method-hiding',
  kind: 'predict-output',
  lesson: 'lesson.core.static-vs-instance',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['parent child', 'child child', 'parent parent', 'child parent'],
  answer: 'parent child',
  explanation:
    'Static methods are not overridden, only hidden: p.kind() is resolved at compile time from the declared type Parent. name() is an instance method, dispatched on the real object.',
  trace: 'trace.json',
});
