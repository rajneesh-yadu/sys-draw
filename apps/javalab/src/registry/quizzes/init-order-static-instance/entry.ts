import { defineQuiz, javaFiles } from '../../kit';

export const initOrderStaticInstance = defineQuiz({
  id: 'quiz.init-order-static-instance',
  kind: 'predict-output',
  lesson: 'lesson.core.initialization-order',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'static block\ninstance block\nconstructor\ninstance block\nconstructor',
    'static block\nconstructor\ninstance block\nconstructor\ninstance block',
    'static block\ninstance block\nconstructor\nstatic block\ninstance block\nconstructor',
    'instance block\nstatic block\nconstructor\ninstance block\nconstructor',
  ],
  answer: 'static block\ninstance block\nconstructor\ninstance block\nconstructor',
  explanation:
    'The static initialiser runs once, when the class is initialised (first use). Instance initialisers run on every new, before the constructor body.',
  trace: 'trace.json',
});
