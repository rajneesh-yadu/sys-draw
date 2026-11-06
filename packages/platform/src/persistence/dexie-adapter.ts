/**
 * IndexedDB via Dexie. Tables: `meta` (key → value: 'workspace', 'ui'), `boards` (one row per
 * board + its layout), `backups` (data that could not be loaded), `links` (cross-app links, M01).
 * The Dexie schema version below is about table layout only; the document format is versioned by
 * each app's `schemaVersion`. One database per origin is shared by every app on the host.
 */
import Dexie, { type Table } from 'dexie';
import type { LinkStorage } from '../links';
import type { StorageAdapter, StoredBoard, StoredUi, StoredWorkspace } from './adapter';

interface MetaRow {
  key: string;
  value: unknown;
}

interface BackupRow {
  id?: number;
  at: string;
  reason: string;
  raw: unknown;
}

class SysDrawDb extends Dexie {
  meta!: Table<MetaRow, string>;
  boards!: Table<StoredBoard, string>;
  backups!: Table<BackupRow, number>;
  links!: Table<{ id: string }, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ meta: 'key', boards: 'id', backups: '++id, at' });
    // v2 (M01): add the links table; existing tables are untouched.
    this.version(2).stores({ links: 'id, from.boardId, to.boardId' });
  }
}

/** Kept as 'sysdraw' (the pre-monorepo name) so existing boards load from the shared database. */
export const DEFAULT_DB_NAME = 'sysdraw';

export function createDexieAdapter(name: string = DEFAULT_DB_NAME): StorageAdapter &
  LinkStorage & {
    db: Dexie;
  } {
  const db = new SysDrawDb(name);
  const isRecord = (x: unknown): x is Record<string, unknown> =>
    typeof x === 'object' && x !== null && !Array.isArray(x);

  return {
    db,
    async read(): Promise<StoredWorkspace | null> {
      return db.transaction('r', db.meta, db.boards, async () => {
        const ws = await db.meta.get('workspace');
        if (!ws || !isRecord(ws.value)) return null;
        const ui = await db.meta.get('ui');
        return {
          workspace: ws.value,
          boards: await db.boards.toArray(),
          ui: isRecord(ui?.value) ? (ui.value as StoredUi) : undefined,
        };
      });
    },
    async write(change) {
      await db.transaction('rw', db.meta, db.boards, async () => {
        await db.meta.bulkPut([
          { key: 'workspace', value: change.workspace },
          { key: 'ui', value: change.ui },
        ]);
        if (change.put.length > 0) await db.boards.bulkPut(change.put);
        if (change.remove.length > 0) await db.boards.bulkDelete(change.remove);
      });
    },
    async replaceAll(state) {
      await db.transaction('rw', db.meta, db.boards, async () => {
        await db.boards.clear();
        await db.meta.bulkPut([
          { key: 'workspace', value: state.workspace },
          { key: 'ui', value: state.ui },
        ]);
        await db.boards.bulkPut(state.boards);
      });
    },
    async backup(raw, reason) {
      await db.backups.add({ at: new Date().toISOString(), reason, raw });
    },
    async readLinks() {
      return db.links.toArray();
    },
    async putLink(link) {
      await db.links.put(structuredClone(link));
    },
    async removeLink(id) {
      await db.links.delete(id);
    },
  };
}
