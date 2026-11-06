import { defineRenderer } from '../../kit';

export const linkedList = defineRenderer({
  id: 'renderer.linkedlist',
  matches: ['java.util.LinkedList'],
  component: 'LinkedListRenderer',
  description: 'Doubly linked nodes from first to last, each with prev and next links.',
});
