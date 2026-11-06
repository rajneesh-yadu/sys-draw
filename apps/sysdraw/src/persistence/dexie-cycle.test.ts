import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { openWorkspace } from './session';
import { addNode, makeStores } from './test-utils';

/** The platform Dexie adapter under SysDraw's session (moved from dexie-adapter.test.ts in M01). */
describe('Dexie adapter (fake IndexedDB)', () => {
  it('full cycle: edit, autosave, reopen the database, everything is back', async () => {
    const a = makeStores();
    const s1 = await openWorkspace(a.ws, createDexieAdapter('test-cycle'), { delayMs: 5 });
    addNode(a.board);
    a.ws.getState().createBoard(undefined, 'Second');
    addNode(a.board, 100);
    await s1.autosave.stop();

    const b = makeStores(1000);
    const s2 = await openWorkspace(b.ws, createDexieAdapter('test-cycle'));
    expect(s2.status).toBe('loaded');
    expect(b.ws.getState().data).toEqual(a.ws.getState().data);
    await s2.autosave.stop();
  });
});
