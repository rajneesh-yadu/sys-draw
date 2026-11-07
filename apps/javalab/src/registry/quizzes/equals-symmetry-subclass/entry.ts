import { defineQuiz, javaFiles } from '../../kit';

export const equalsSymmetrySubclass = defineQuiz({
  id: 'quiz.equals-symmetry-subclass',
  kind: 'predict-output',
  lesson: 'lesson.core.equals-vs-identity',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['false\ntrue', 'true\nfalse', 'false\nfalse', 'true\ntrue'],
  answer: 'true\nfalse',
  explanation:
    'Shape.equals accepts any Shape, ColouredShape.equals only ColouredShapes: equals is no longer symmetric. Collections then behave differently depending on which side calls equals. Prefer composition, or compare getClass().',
  trace: 'trace.json',
});
