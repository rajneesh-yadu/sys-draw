import { defineRenderer } from '../../kit';

export const treeMap = defineRenderer({
  id: 'renderer.treemap',
  matches: ['java.util.TreeMap', 'java.util.TreeSet'],
  component: 'TreeMapRenderer',
  description:
    'The red-black tree: sorted keys left to right, red and black nodes, the root and its depth. A TreeSet is a TreeMap of keys.',
});
