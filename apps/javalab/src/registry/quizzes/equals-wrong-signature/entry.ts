import { defineQuiz, javaFiles } from '../../kit';

export const equalsWrongSignature = defineQuiz({
  id: 'quiz.equals-wrong-signature',
  kind: 'spot-the-bug',
  lesson: 'lesson.core.equals-vs-identity',
  prompt: 'Money looks like it overrides equals, but a HashSet still keeps duplicates. Why?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'hashCode must not use Long.hashCode',
    'HashSet ignores equals and only uses hashCode',
    'equals(Money) overloads instead of overriding equals(Object)',
    'cents must not be final',
  ],
  answer: 'equals(Money) overloads instead of overriding equals(Object)',
  explanation:
    'HashSet calls equals(Object). A method taking Money is a different overload that HashSet never calls, so the set holds 2. Adding @Override would have turned this into a compile error.',
  trace: 'trace.json',
});
