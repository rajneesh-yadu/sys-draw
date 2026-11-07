import { defineQuiz, javaFiles } from '../../kit';

export const finalReferenceMutable = defineQuiz({
  id: 'quiz.final-reference-mutable',
  kind: 'predict-output',
  lesson: 'lesson.core.final-keyword',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[ana, bo]', '[]', 'It does not compile', '[bo]'],
  answer: '[bo]',
  explanation:
    'final means the variable cannot be pointed at another list. The list it points at is still mutable. For an unchangeable list use List.of or List.copyOf.',
  trace: 'trace.json',
});
