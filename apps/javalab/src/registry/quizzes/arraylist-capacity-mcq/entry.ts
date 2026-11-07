import { defineQuiz } from '../../kit';

export const arraylistCapacityMcq = defineQuiz({
  id: 'quiz.arraylist-capacity-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.arraylist-vs-linkedlist',
  prompt: "An ArrayList's backing array is full. What does add do?",
  options: [
    'Links a second array after the first',
    'Doubles the array in place without copying',
    'Allocates an array about 1.5 times larger and copies the elements',
    'Throws IndexOutOfBoundsException',
  ],
  answer: 'Allocates an array about 1.5 times larger and copies the elements',
  explanation:
    'ArrayList grows by oldCapacity + oldCapacity / 2. The copy is O(n), but it happens rarely enough that add is amortised O(1).',
});
