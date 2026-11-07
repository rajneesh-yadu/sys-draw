import { defineQuiz } from '../../kit';

export const treemapComplexityMcq = defineQuiz({
  id: 'quiz.treemap-complexity-mcq',
  kind: 'mcq',
  lesson: 'lesson.collections.treemap',
  prompt: 'What is the time complexity of get and put on a TreeMap with n entries?',
  options: ['O(1)', 'O(log n)', 'O(n log n)', 'O(n)'],
  answer: 'O(log n)',
  explanation:
    'TreeMap is a red-black tree, a balanced binary search tree: its height stays O(log n). HashMap is O(1) on average but unordered.',
});
