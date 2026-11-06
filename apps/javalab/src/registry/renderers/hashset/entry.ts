import { defineRenderer } from '../../kit';

export const hashSet = defineRenderer({
  id: 'renderer.hashset',
  matches: ['java.util.HashSet'],
  component: 'HashSetRenderer',
  description:
    'A HashSet is a HashMap of element → one shared dummy value: the same buckets, chains and tree bins, keys only.',
});
