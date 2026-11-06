import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDexieAdapter } from './dexie-adapter';

describe('Dexie adapter (fake IndexedDB)', () => {
  it('starts empty, writes, deletes and reads back', async () => {
    const a = createDexieAdapter('test-basic');
    expect(await a.read()).toBeNull();
    await a.write({
      workspace: { schemaVersion: 1 },
      put: [
        { id: 'board_a', board: { n: 1 }, layout: { groupFrames: {} } },
        { id: 'board_b', board: { n: 2 } },
      ],
      remove: [],
      ui: { activeBoardId: 'board_b' },
    });
    await a.write({ workspace: { schemaVersion: 1 }, put: [], remove: ['board_a'], ui: {} });
    const s = await a.read();
    expect(s).toEqual({
      workspace: { schemaVersion: 1 },
      boards: [{ id: 'board_b', board: { n: 2 } }],
      ui: {},
    });
    await a.replaceAll({ workspace: { schemaVersion: 1 }, boards: [], ui: {} });
    expect((await a.read())!.boards).toEqual([]);
    await a.backup({ any: 'thing' }, 'test');
    a.db.close();
  });

  it('keeps v1 data when the links table is added, and stores links', async () => {
    const { default: Dexie } = await import('dexie');
    const old = new Dexie('test-upgrade');
    old.version(1).stores({ meta: 'key', boards: 'id', backups: '++id, at' });
    await old.table('meta').put({ key: 'workspace', value: { schemaVersion: 1 } });
    await old.table('boards').put({ id: 'board_a', board: { n: 1 } });
    old.close();

    const a = createDexieAdapter('test-upgrade');
    expect(await a.read()).toEqual({
      workspace: { schemaVersion: 1 },
      boards: [{ id: 'board_a', board: { n: 1 } }],
      ui: undefined,
    });
    expect(await a.readLinks()).toEqual([]);
    const link = {
      id: 'link_1',
      from: { app: 'sysdraw' as const, boardId: 'board_a', nodeId: 'node_1' },
      to: { app: 'javalab' as const, boardId: 'board_b' },
      createdAt: '2026-11-06T00:00:00.000Z',
    };
    await a.putLink(link);
    expect(await a.readLinks()).toEqual([link]);
    await a.removeLink('link_1');
    expect(await a.readLinks()).toEqual([]);
    a.db.close();
  });
});

describe('Dexie adapter scopes (J01: one database, one workspace per app)', () => {
  it('keeps a scoped workspace invisible to the default one, and the reverse', async () => {
    const sys = createDexieAdapter('test-scopes');
    const lab = createDexieAdapter('test-scopes', { scope: 'javalab' });
    await sys.write({
      workspace: { schemaVersion: 2, app: 'sysdraw' },
      put: [{ id: 'board_s', board: { kind: 'system' } }],
      remove: [],
      ui: { activeBoardId: 'board_s' },
    });
    expect(await lab.read()).toBeNull();
    await lab.replaceAll({
      workspace: { schemaVersion: 1, app: 'javalab' },
      boards: [{ id: 'board_c', board: { kind: 'code' }, layout: {} }],
      ui: { activeBoardId: 'board_c' },
    });
    expect(await sys.read()).toEqual({
      workspace: { schemaVersion: 2, app: 'sysdraw' },
      boards: [{ id: 'board_s', board: { kind: 'system' } }],
      ui: { activeBoardId: 'board_s' },
    });
    expect(await lab.read()).toEqual({
      workspace: { schemaVersion: 1, app: 'javalab' },
      boards: [{ id: 'board_c', board: { kind: 'code' }, layout: {} }],
      ui: { activeBoardId: 'board_c' },
    });
    // Neither can delete or clear the other's boards.
    await sys.write({ workspace: { schemaVersion: 2 }, put: [], remove: ['board_c'], ui: {} });
    await sys.replaceAll({ workspace: { schemaVersion: 2 }, boards: [], ui: {} });
    expect((await lab.read())!.boards.map((b) => b.id)).toEqual(['board_c']);
    await lab.write({ workspace: { schemaVersion: 1 }, put: [], remove: ['board_c'], ui: {} });
    expect((await lab.read())!.boards).toEqual([]);
    sys.db.close();
    lab.db.close();
  });

  it('rejects odd scope names', () => {
    expect(() => createDexieAdapter('test-scope-name', { scope: 'Java Lab' })).toThrow(/scope/);
  });
});
