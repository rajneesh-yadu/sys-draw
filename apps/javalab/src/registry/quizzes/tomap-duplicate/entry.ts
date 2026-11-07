import { defineQuiz, javaFiles } from '../../kit';

export const tomapDuplicate = defineQuiz({
  id: 'quiz.tomap-duplicate',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'duplicate key\n{a=5, b=6}',
    '{a=5, b=6}\n{a=7, b=6}',
    'duplicate key\n{a=7, b=6}',
    '{a=7, b=6}\n{a=7, b=6}',
  ],
  answer: 'duplicate key\n{a=7, b=6}',
  explanation:
    'Two-argument toMap throws IllegalStateException on a duplicate key. The three-argument form takes a merge function to resolve it.',
  trace: 'trace.json',
});
