import { defineQuiz, javaFiles } from '../../kit';

export const staticContextError = defineQuiz({
  id: 'quiz.static-context-error',
  kind: 'spot-the-bug',
  lesson: 'lesson.core.static-vs-instance',
  prompt: 'This class does not compile. Which line is wrong?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['System.out.println(visits);', 'page.visit();', 'visits++;', 'private int visits = 0;'],
  answer: 'System.out.println(visits);',
  explanation:
    'main is static: it has no `this`, so it cannot read the instance field visits directly. It must go through an object: page.visits.',
});
