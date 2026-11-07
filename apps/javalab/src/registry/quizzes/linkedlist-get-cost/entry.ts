import { defineQuiz } from '../../kit';

export const linkedlistGetCost = defineQuiz({
  id: 'quiz.linkedlist-get-cost',
  kind: 'mcq',
  lesson: 'lesson.collections.arraylist-vs-linkedlist',
  prompt: 'Which operation is O(1) on LinkedList but O(n) on ArrayList?',
  options: [
    'Appending to the end',
    'Iterating over all elements',
    'get(i)',
    'Removing the first element',
  ],
  answer: 'Removing the first element',
  explanation:
    'ArrayList.remove(0) shifts every other element left. LinkedList unlinks its head node. get(i) is the other way round: O(1) for ArrayList, O(n) for LinkedList.',
});
