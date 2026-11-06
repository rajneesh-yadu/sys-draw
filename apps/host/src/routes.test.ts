import { describe, expect, it } from 'vitest';
import { resolveRoute, type AppRoute } from './routes';

const app = (id: AppRoute['id']): AppRoute => ({
  id,
  prefix: `/${id}`,
  title: id,
  load: () => Promise.resolve({ mount: () => () => {} }),
});
const routes = [app('sysdraw'), app('javalab')];

describe('resolveRoute', () => {
  it('mounts the app whose prefix matches', () => {
    expect(resolveRoute('/sysdraw', routes)).toEqual({ kind: 'app', route: routes[0] });
    expect(resolveRoute('/sysdraw/', routes)).toEqual({ kind: 'app', route: routes[0] });
    expect(resolveRoute('/javalab/board/board_1', routes)).toEqual({
      kind: 'app',
      route: routes[1],
    });
  });
  it('redirects / and unknown paths to the first app', () => {
    expect(resolveRoute('/', routes)).toEqual({ kind: 'redirect', to: '/sysdraw' });
    expect(resolveRoute('/nope', routes)).toEqual({ kind: 'redirect', to: '/sysdraw' });
    expect(resolveRoute('/sysdrawx', routes)).toEqual({ kind: 'redirect', to: '/sysdraw' });
  });
});
