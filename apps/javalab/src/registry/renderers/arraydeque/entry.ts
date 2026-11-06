import { defineRenderer } from '../../kit';

export const arrayDeque = defineRenderer({
  id: 'renderer.arraydeque',
  matches: ['java.util.ArrayDeque'],
  component: 'ArrayDequeRenderer',
  description:
    'The circular array: head and tail indexes moving around a ring of slots, wrapping past the end.',
});
