import { defineQuiz } from '../../kit';

export const passByValueMcq = defineQuiz({
  id: 'quiz.pass-by-value-mcq',
  kind: 'mcq',
  lesson: 'lesson.core.pass-by-value',
  prompt: 'Which statement about Java argument passing is true?',
  options: [
    'Strings are passed by reference because they are objects',
    'Primitives are passed by value, objects by reference',
    'Objects are copied when passed to a method',
    'Everything is passed by value; for objects the value is a reference',
  ],
  answer: 'Everything is passed by value; for objects the value is a reference',
  explanation:
    "The method gets a copy of whatever the variable holds. For an object variable that is a reference, so the method can change the object but never the caller's variable.",
});
