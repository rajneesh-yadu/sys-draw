import { defineRenderer } from '../../kit';

export const arrayList = defineRenderer({
  id: 'renderer.arraylist',
  matches: ['java.util.ArrayList'],
  component: 'ArrayListRenderer',
  description:
    'The backing array: size (used slots) vs capacity (array length), and the ×1.5 copy into a bigger array when it is full.',
});
