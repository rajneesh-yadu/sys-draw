import { defineQuiz, javaFiles } from '../../kit';

export const equalsVsIdentityNewString = defineQuiz({
  id: 'quiz.equals-vs-identity-new-string',
  kind: 'predict-output',
  lesson: 'lesson.core.equals-vs-identity',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['false\nfalse\nfalse', 'false\ntrue\nfalse', 'true\ntrue\ntrue', 'false\ntrue\ntrue'],
  answer: 'false\ntrue\ntrue',
  explanation:
    '== compares references: two new objects. equals compares the characters. Equal objects must have equal hash codes, and String keeps that contract.',
  trace: 'trace.json',
});
