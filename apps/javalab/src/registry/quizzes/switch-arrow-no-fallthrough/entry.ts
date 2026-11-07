import { defineQuiz, javaFiles } from '../../kit';

export const switchArrowNoFallthrough = defineQuiz({
  id: 'quiz.switch-arrow-no-fallthrough',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'sat sun any | weekend',
    'sat | weekend',
    'sat  | weekend',
    'sat sun any | weekendweekday',
  ],
  answer: 'sat sun any | weekend',
  explanation:
    'Colon-style cases fall through to the next case unless you break. Arrow cases never fall through, can list several labels and make switch an expression.',
  trace: 'trace.json',
});
