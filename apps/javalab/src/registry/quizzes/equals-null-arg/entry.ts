import { defineQuiz } from '../../kit';

export const equalsNullArg = defineQuiz({
  id: 'quiz.equals-null-arg',
  kind: 'mcq',
  lesson: 'lesson.core.equals-vs-identity',
  prompt: 'What must x.equals(null) return for any non-null x, by the equals contract?',
  options: ['It throws NullPointerException', 'true', 'It depends on the class', 'false'],
  answer: 'false',
  explanation:
    'The contract in Object.equals: for any non-null reference x, x.equals(null) returns false. A pattern match like `o instanceof Point p` handles null for free.',
});
