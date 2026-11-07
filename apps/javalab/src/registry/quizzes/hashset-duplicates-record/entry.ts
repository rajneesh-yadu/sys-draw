import { defineQuiz, javaFiles } from '../../kit';

export const hashsetDuplicatesRecord = defineQuiz({
  id: 'quiz.hashset-duplicates-record',
  kind: 'predict-output',
  lesson: 'lesson.collections.hashset',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'false\nfalse\ntrue\n2',
    'true\ntrue\ntrue\n3',
    'true\nfalse\ntrue\n2',
    'true\nfalse\nfalse\n1',
  ],
  answer: 'true\nfalse\ntrue\n2',
  explanation:
    'Records get equals and hashCode from their components, so two TEE/40 records are equal. add returns false when the element was already there.',
  trace: 'trace.json',
});
