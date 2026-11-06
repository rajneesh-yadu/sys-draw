/**
 * The Link store: every cross-app link of the shared workspace. M01 ships it empty — no app
 * creates links yet (the bridge, B01, does). Storage is any `LinkStorage` (Dexie `links` table
 * in the app, memory in tests); the store validates what it reads and skips invalid rows.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import { LinkSchema, type Link } from './schemas';

export interface LinkStorage {
  readLinks(): Promise<unknown[]>;
  putLink(link: Link): Promise<void>;
  removeLink(id: string): Promise<void>;
}

export interface LinkState {
  links: Link[];
  /** Read every stored link (invalid rows are skipped and returned as warnings). */
  load(): Promise<{ warnings: string[] }>;
  add(link: Link): Promise<void>;
  remove(id: string): Promise<void>;
  /** The link from a SysDraw node, if any. */
  forNode(boardId: string, nodeId: string): Link | undefined;
  /** Links that touch a board on either side. */
  forBoard(boardId: string): Link[];
}

export type LinkStore = StoreApi<LinkState>;

export function createMemoryLinkStorage(initial: Link[] = []): LinkStorage & { rows: Link[] } {
  const storage = {
    rows: structuredClone(initial),
    readLinks: () => Promise.resolve(structuredClone(storage.rows) as unknown[]),
    putLink(link: Link) {
      storage.rows = [...storage.rows.filter((l) => l.id !== link.id), structuredClone(link)];
      return Promise.resolve();
    },
    removeLink(id: string) {
      storage.rows = storage.rows.filter((l) => l.id !== id);
      return Promise.resolve();
    },
  };
  return storage;
}

export function createLinkStore(storage: LinkStorage = createMemoryLinkStorage()): LinkStore {
  return createStore<LinkState>()((set, get) => ({
    links: [],
    async load() {
      const warnings: string[] = [];
      const links: Link[] = [];
      for (const raw of await storage.readLinks()) {
        const res = LinkSchema.safeParse(raw);
        if (res.success) links.push(res.data);
        else warnings.push(`Skipped an invalid link: ${res.error.issues[0]?.message ?? ''}`);
      }
      set({ links });
      return { warnings };
    },
    async add(link) {
      const valid = LinkSchema.parse(link);
      await storage.putLink(valid);
      set((s) => ({ links: [...s.links.filter((l) => l.id !== valid.id), valid] }));
    },
    async remove(id) {
      await storage.removeLink(id);
      set((s) => ({ links: s.links.filter((l) => l.id !== id) }));
    },
    forNode: (boardId, nodeId) =>
      get().links.find((l) => l.from.boardId === boardId && l.from.nodeId === nodeId),
    forBoard: (boardId) =>
      get().links.filter((l) => l.from.boardId === boardId || l.to.boardId === boardId),
  }));
}
