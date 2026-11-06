import { defineRenderer } from '../../kit';

export const priorityQueue = defineRenderer({
  id: 'renderer.priorityqueue',
  matches: ['java.util.PriorityQueue'],
  component: 'PriorityQueueRenderer',
  description:
    'The binary heap twice: as a tree (parent ≤ children) and as the array it really is (children of i at 2i+1 and 2i+2).',
});
