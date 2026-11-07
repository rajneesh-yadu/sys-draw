import { defineQuiz, javaFiles } from '../../kit';

export const initOrderParentChild = defineQuiz({
  id: 'quiz.init-order-parent-child',
  kind: 'predict-output',
  lesson: 'lesson.core.initialization-order',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'Base static\nDerived static\nBase()\nDerived()',
    'Base static\nBase()\nDerived static\nDerived()',
    'Derived static\nBase static\nBase()\nDerived()',
    'Base static\nDerived static\nDerived()\nBase()',
  ],
  answer: 'Base static\nDerived static\nBase()\nDerived()',
  explanation:
    "Initialising Derived first initialises its superclass. Then the object is built top-down: the constructor's implicit super() runs Base() before Derived's body.",
  trace: 'trace.json',
});
