import { defineQuiz, javaFiles } from '../../kit';

export const optionalMapFlatmap = defineQuiz({
  id: 'quiz.optional-map-flatmap',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['bo\nBO', 'nobody\nBO', 'Optional.empty\nBO', 'nobody\nnobody'],
  answer: 'nobody\nBO',
  explanation:
    "ana's manager is bo, and bo has none: flatMap chains Optional-returning calls without nesting, ending empty. map transforms a present value.",
  trace: 'trace.json',
});
