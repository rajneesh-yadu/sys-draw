import { defineQuiz } from '../../kit';

export const invarianceMcq = defineQuiz({
  id: 'quiz.invariance-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.wildcards-pecs',
  prompt: 'Is a List<Integer> a List<Number>?',
  options: [
    'Only if the list is immutable',
    'Only at run time',
    'No: generics are invariant; use List<? extends Number> to accept both',
    'Yes, because Integer extends Number',
  ],
  answer: 'No: generics are invariant; use List<? extends Number> to accept both',
  explanation:
    'If it were, you could add a Double to a list of Integers through the List<Number> reference. Arrays are covariant and pay for it with ArrayStoreException at run time.',
});
