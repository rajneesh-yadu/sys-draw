import { defineQuiz } from '../../kit';

export const pqTopkMcq = defineQuiz({
  id: 'quiz.pq-topk-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.priorityqueue',
  prompt: 'To keep the 10 largest numbers from a long stream, which heap do you keep?',
  options: [
    'A sorted ArrayList re-sorted on every insert',
    'A min-heap of size 10, evicting its smallest when a bigger number arrives',
    'A max-heap of size 10',
    'A max-heap holding every number',
  ],
  answer: 'A min-heap of size 10, evicting its smallest when a bigger number arrives',
  explanation:
    "The min-heap's head is the smallest of the current top 10, the one to evict. That is O(n log k) time and O(k) memory.",
});
