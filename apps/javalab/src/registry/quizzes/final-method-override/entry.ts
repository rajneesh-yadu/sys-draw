import { defineQuiz } from '../../kit';

export const finalMethodOverride = defineQuiz({
  id: 'quiz.final-method-override',
  kind: 'mcq',
  lesson: 'lesson.core.final-keyword',
  prompt: 'What does `final` on a method mean?',
  options: [
    'Its return value is cached',
    'Subclasses cannot override it',
    'Its parameters cannot be changed',
    'It can only be called once',
  ],
  answer: 'Subclasses cannot override it',
  explanation:
    'final on a method forbids overriding; on a class it forbids subclassing (String is final); on a variable it forbids reassignment.',
});
