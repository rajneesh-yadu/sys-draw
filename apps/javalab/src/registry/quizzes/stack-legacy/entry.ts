import { defineQuiz } from '../../kit';

export const stackLegacy = defineQuiz({
  id: 'quiz.stack-legacy',
  kind: 'mcq',
  lesson: 'lesson.collections.arraydeque',
  prompt: 'Which is the recommended stack type in modern Java?',
  options: [
    'ArrayDeque used through the Deque interface',
    'LinkedList used as a List',
    'java.util.Stack',
    'Vector',
  ],
  answer: 'ArrayDeque used through the Deque interface',
  explanation:
    'Stack extends Vector: every method is synchronized and it exposes list operations like get(i). The Deque javadoc recommends ArrayDeque for both stacks and queues.',
});
