import { defineQuiz, javaFiles } from '../../kit';

export const effectivelyFinalLambda = defineQuiz({
  id: 'quiz.effectively-final-lambda',
  kind: 'spot-the-bug',
  lesson: 'lesson.core.final-keyword',
  prompt: 'Which line makes this fail to compile?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'bonus = 20;',
    'List<Integer> scores = List.of(1, 2, 3);',
    'int bonus = 10;',
    'Nothing: it prints 21, 22, 23',
  ],
  answer: 'bonus = 20;',
  explanation:
    'A lambda may only capture locals that are final or effectively final. Reassigning bonus makes it neither, so the lambda line reports the error; removing the reassignment (or copying into a new final variable) fixes it.',
});
