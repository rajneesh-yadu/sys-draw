import { defineQuiz } from '../../kit';

export const comparableVsComparatorMcq = defineQuiz({
  id: 'quiz.comparable-vs-comparator-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.comparable-vs-comparator',
  prompt: 'When do you write a Comparator rather than implement Comparable?',
  options: [
    'Comparators are only for primitive types',
    'Always: Comparable is deprecated',
    'When the class is a record',
    "When you need an order other than the type's one natural order, or cannot change the class",
  ],
  answer:
    "When you need an order other than the type's one natural order, or cannot change the class",
  explanation:
    'Comparable defines a single natural ordering inside the class. Comparators are external and composable (comparing, thenComparing, reversed), so one class can be sorted many ways.',
});
