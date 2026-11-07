import { defineQuiz } from '../../kit';

export const genericArrayMcq = defineQuiz({
  id: 'quiz.generic-array-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.generics-type-erasure',
  prompt: 'Why is `new T[10]` not allowed inside a generic class?',
  options: [
    'Arrays of size 10 must be declared static',
    'T could be a primitive type',
    'T is erased, so the JVM would not know which array type to create',
    'Generic classes cannot use arrays at all',
  ],
  answer: 'T is erased, so the JVM would not know which array type to create',
  explanation:
    'Arrays know their element type at run time (they are reified), generics do not. Use a List<T>, or pass a Class<T> / IntFunction<T[]> to create the array.',
});
