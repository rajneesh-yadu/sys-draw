/** The apps the host mounts. Each is imported only when its route is opened. */
import type { AppRoute } from './routes';

export const ROUTES: readonly AppRoute[] = [
  {
    id: 'sysdraw',
    prefix: '/sysdraw',
    title: 'SysDraw',
    load: () => import('@repo/sysdraw/mount'),
  },
  {
    id: 'javalab',
    prefix: '/javalab',
    title: 'JavaLab',
    load: () => import('@repo/javalab/mount'),
  },
];
