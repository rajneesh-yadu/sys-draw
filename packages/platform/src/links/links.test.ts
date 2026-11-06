import { describe, expect, it } from 'vitest';
import {
  createLinkStore,
  createMemoryLinkStorage,
  LinkSchema,
  SeedInputSchema,
  type Link,
} from './index';

const link: Link = {
  id: 'link_1',
  from: { app: 'sysdraw', boardId: 'board_a', nodeId: 'node_orders' },
  to: { app: 'javalab', boardId: 'board_code' },
  createdAt: '2026-11-06T00:00:00.000Z',
};

describe('links', () => {
  it('starts empty', async () => {
    const store = createLinkStore();
    expect(await store.getState().load()).toEqual({ warnings: [] });
    expect(store.getState().links).toEqual([]);
  });

  it('adds, finds, persists and removes', async () => {
    const storage = createMemoryLinkStorage();
    const store = createLinkStore(storage);
    await store.getState().add(link);
    expect(store.getState().forNode('board_a', 'node_orders')).toEqual(link);
    expect(store.getState().forBoard('board_code')).toEqual([link]);
    expect(storage.rows).toEqual([link]);

    const reopened = createLinkStore(storage);
    await reopened.getState().load();
    expect(reopened.getState().links).toEqual([link]);

    await store.getState().remove('link_1');
    expect(store.getState().links).toEqual([]);
    expect(storage.rows).toEqual([]);
  });

  it('skips invalid stored rows with a warning and rejects invalid adds', async () => {
    const storage = createMemoryLinkStorage([link]);
    storage.rows.push({ id: 'bad' } as unknown as Link);
    const store = createLinkStore(storage);
    const { warnings } = await store.getState().load();
    expect(store.getState().links).toEqual([link]);
    expect(warnings).toHaveLength(1);
    await expect(
      store.getState().add({ ...link, to: { app: 'x' } } as unknown as Link),
    ).rejects.toThrow();
  });

  it('validates the spec SeedInput shape', () => {
    expect(LinkSchema.safeParse(link).success).toBe(true);
    const seed = {
      serviceName: 'Orders API',
      flows: [{ name: 'Place order', op: 'write' }],
      dependencies: [
        { name: 'Orders DB', kind: 'sql', resilience: { retries: 2, timeoutMs: 500 } },
      ],
      patterns: ['outbox'],
    };
    expect(SeedInputSchema.parse(seed)).toEqual(seed);
    expect(
      SeedInputSchema.safeParse({ ...seed, dependencies: [{ name: 'x', kind: 'ftp' }] }).success,
    ).toBe(false);
  });
});
