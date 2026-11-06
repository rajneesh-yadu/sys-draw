import { defineRenderer } from '../../kit';

export const concurrentHashMap = defineRenderer({
  id: 'renderer.concurrenthashmap',
  matches: ['java.util.concurrent.ConcurrentHashMap'],
  component: 'ConcurrentHashMapRenderer',
  description:
    'Bins of a ConcurrentHashMap: node chains, TreeBins, forwarding nodes while a resize moves bins, sizeCtl and the striped size counter.',
});
