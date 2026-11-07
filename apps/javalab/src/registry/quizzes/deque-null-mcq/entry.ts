import { defineQuiz } from '../../kit';

export const dequeNullMcq = defineQuiz({
  id: 'quiz.deque-null-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.arraydeque',
  prompt: 'Why does ArrayDeque refuse null elements?',
  options: [
    'Its backing array cannot hold null',
    'poll and peek return null to mean "empty", so a stored null would be ambiguous',
    'Nulls would break its hashing',
    'It is a legacy restriction kept for Stack compatibility',
  ],
  answer: 'poll and peek return null to mean "empty", so a stored null would be ambiguous',
  explanation:
    'offer(null) and push(null) throw NullPointerException. The same goes for most Queue implementations; LinkedList is the odd one out.',
});
