/**
 * IndexedDB via Dexie. Tables: `meta` (key → value: 'workspace', 'ui'), `boards` (one row per
 * board + its layout), `backups` (data that could not be loaded), `links` (cross-app links, M01).
 * The Dexie schema version below is about table layout only; the document format is versioned by
 * each app's `schemaVersion`. One database per origin is shared by every app on the host.
 *
 * J01: `scope` lets several apps keep separate workspaces in that one database. The default
 * (unscoped) workspace is SysDraw's, exactly as before: meta keys 'workspace'/'ui' and board rows
 * without a `scope` field. A scoped adapter (e.g. JavaLab, `scope: 'javalab'`) uses meta keys
 * '<scope>:workspace'/'<scope>:ui' and tags its board rows with `scope`. Each adapter only ever
 * reads, writes or clears its own rows, so SysDraw never sees a code board (and vice versa).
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

/** A board row as stored: scoped apps tag their rows; SysDraw's (default) rows have no `scope`. */
type BoardRow = StoredBoard & { scope?: string };

export interface DexieAdapterOptions {
  /** Workspace namespace inside the shared database; omit for the default (SysDraw) workspace. */
  scope?: string;
}

class SysDrawDb extends Dexie {
  meta!: Table<MetaRow, string>;
  boards!: Table<BoardRow, string>;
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

export function createDexieAdapter(
  name: string = DEFAULT_DB_NAME,
  options: DexieAdapterOptions = {},
): StorageAdapter &
  LinkStorage & {
    db: Dexie;
  } {
  const { scope } = options;
  if (scope !== undefined && !/^[a-z][a-z0-9-]*$/.test(scope)) {
    throw new Error(`Storage scope must be lower-case letters, digits or "-", got "${scope}"`);
  }
  const db = new SysDrawDb(name);
  const isRecord = (x: unknown): x is Record<string, unknown> =>
    typeof x === 'object' && x !== null && !Array.isArray(x);
  const WS_KEY = scope === undefined ? 'workspace' : `${scope}:workspace`;
  const UI_KEY = scope === undefined ? 'ui' : `${scope}:ui`;
  const mine = (row: BoardRow) => row.scope === scope;
  const toRow = (b: StoredBoard): BoardRow => (scope === undefined ? b : { ...b, scope });
  const fromRow = ({ scope: _scope, ...b }: BoardRow): StoredBoard => b;
  /** Own board ids (only these may be deleted by this adapter). */
  const ownIds = async (ids: string[]) =>
    (await db.boards.bulkGet(ids)).filter((r): r is BoardRow => !!r && mine(r)).map((r) => r.id);

  return {
    db,
    async read(): Promise<StoredWorkspace | null> {
      return db.transaction('r', db.meta, db.boards, async () => {
        const ws = await db.meta.get(WS_KEY);
        if (!ws || !isRecord(ws.value)) return null;
        const ui = await db.meta.get(UI_KEY);
        return {
          workspace: ws.value,
          boards: (await db.boards.filter(mine).toArray()).map(fromRow),
          ui: isRecord(ui?.value) ? (ui.value as StoredUi) : undefined,
        };
      });
    },
    async write(change) {
      await db.transaction('rw', db.meta, db.boards, async () => {
        await db.meta.bulkPut([
          { key: WS_KEY, value: change.workspace },
          { key: UI_KEY, value: change.ui },
        ]);
        if (change.put.length > 0) await db.boards.bulkPut(change.put.map(toRow));
        if (change.remove.length > 0) await db.boards.bulkDelete(await ownIds(change.remove));
      });
    },
    async replaceAll(state) {
      await db.transaction('rw', db.meta, db.boards, async () => {
        await db.boards.filter(mine).delete();
        await db.meta.bulkPut([
          { key: WS_KEY, value: state.workspace },
          { key: UI_KEY, value: state.ui },
        ]);
        await db.boards.bulkPut(state.boards.map(toRow));
      });
    },
    async backup(raw, reason) {
      const why = scope === undefined ? reason : `[${scope}] ${reason}`;
      await db.backups.add({ at: new Date().toISOString(), reason: why, raw });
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
