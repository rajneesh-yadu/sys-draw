import { defineRenderer } from '../../kit';

export const hashMap = defineRenderer({
  id: 'renderer.hashmap',
  matches: ['java.util.HashMap'],
  component: 'HashMapRenderer',
  description:
    'The bucket table: hash → index, chains of nodes, tree bins (red-black) once a bucket holds 8+ entries and the table has 64+ buckets, and the doubling when size passes the threshold. LinkedHashMap draws the same way.',
});
