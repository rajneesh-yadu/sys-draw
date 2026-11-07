import { defineQuiz } from '../../kit';

export const hashsetIterationOrder = defineQuiz({
  id: 'quiz.hashset-iteration-order',
  kind: 'mcq',
  lesson: 'lesson.collections.hashset',
  prompt: 'You need a Set that remembers insertion order. Which do you use?',
  options: ['TreeSet', 'HashSet', 'LinkedHashSet', 'EnumSet'],
  answer: 'LinkedHashSet',
  explanation:
    'HashSet gives no order guarantee, TreeSet sorts, EnumSet uses enum declaration order. LinkedHashSet keeps a linked list through the entries in insertion order.',
});
