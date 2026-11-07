import { defineQuiz } from '../../kit';

export const checkedOrUncheckedMcq = defineQuiz({
  id: 'quiz.checked-or-unchecked-mcq',
  kind: 'mcq',
  lesson: 'lesson.core.checked-vs-unchecked',
  prompt: 'Which of these is a checked exception?',
  options: [
    'ArithmeticException',
    'IllegalArgumentException',
    'IOException',
    'NullPointerException',
  ],
  answer: 'IOException',
  explanation:
    'Checked exceptions extend Exception but not RuntimeException; the compiler forces you to catch or declare them. The other three extend RuntimeException.',
});
