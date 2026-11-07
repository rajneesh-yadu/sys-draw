import { defineQuiz, javaFiles } from '../../kit';

export const stringConcatIdentity = defineQuiz({
  id: 'quiz.string-concat-identity',
  kind: 'predict-output',
  lesson: 'lesson.core.string-pool',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['false\nfalse\ntrue', 'true\nfalse\ntrue', 'true\nfalse\nfalse', 'true\ntrue\ntrue'],
  answer: 'true\nfalse\ntrue',
  explanation:
    '"hel" + "lo" is a constant expression, folded at compile time into the pooled "hello". part + "lo" is built at run time, so it is a new object; intern() returns the pooled copy.',
  trace: 'trace.json',
});
