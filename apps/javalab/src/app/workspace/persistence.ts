/**
 * Loading and autosaving the JavaLab workspace through any platform `StorageAdapter` (Dexie with
 * scope 'javalab' in the browser, memory in tests). Load migrates and repairs, keeping a backup of
 * anything it could not use; autosave writes only the boards that changed, debounced.
 */
import type { StorageAdapter } from '@repo/platform';
import { decodeWorkspace, encodeChanges, encodeWorkspace, type JavaLabData } from '@/core';
import { createWorkspaceStore, type WorkspaceStore } from './store';

export interface Autosave {
  /** Write pending changes now. */
  flush(): Promise<void>;
  /** Flush, then stop listening. */
  stop(): Promise<void>;
}

export interface OpenedWorkspace {
  store: WorkspaceStore;
  autosave: Autosave;
  warnings: string[];
}

export const AUTOSAVE_DELAY_MS = 400;

export async function openWorkspace(
  adapter: StorageAdapter,
  options: { delayMs?: number | undefined; preferBoardId?: string | undefined } = {},
): Promise<OpenedWorkspace> {
  const decoded = decodeWorkspace(await adapter.read());
  for (const b of decoded.backups) await adapter.backup(b.raw, b.reason);
  const preferred = options.preferBoardId;
  const activeBoardId =
    preferred !== undefined && decoded.data.boards[preferred] ? preferred : decoded.activeBoardId;
  if (decoded.rewrite) {
    await adapter.replaceAll(encodeWorkspace(decoded.data, { activeBoardId }));
  }
  const store = createWorkspaceStore({ data: decoded.data, activeBoardId });
  const autosave = startAutosave(store, adapter, decoded.data, options.delayMs);
  return { store, autosave, warnings: decoded.warnings };
}

export function startAutosave(
  store: WorkspaceStore,
  adapter: StorageAdapter,
  saved: JavaLabData,
  delayMs: number = AUTOSAVE_DELAY_MS,
): Autosave {
  let lastData = saved;
  let lastActive = store.getState().activeBoardId;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> = Promise.resolve();

  const dirty = () => {
    const s = store.getState();
    return s.data !== lastData || s.activeBoardId !== lastActive;
  };

  const save = async () => {
    if (!dirty()) return;
    const { data, activeBoardId, setSaveState } = store.getState();
    setSaveState('saving');
    try {
      await adapter.write(encodeChanges(lastData, data, { activeBoardId }));
      lastData = data;
      lastActive = activeBoardId;
      setSaveState(dirty() ? 'unsaved' : 'saved');
    } catch (e) {
      console.error('[javalab] Save failed:', e);
      setSaveState('error', e instanceof Error ? e.message : String(e));
    }
  };

  const flush = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    running = running.then(save);
    return running;
  };

  const unsubscribe = store.subscribe((s, prev) => {
    if (s.data === prev.data && s.activeBoardId === prev.activeBoardId) return;
    if (s.saveState !== 'unsaved' && s.saveState !== 'saving') s.setSaveState('unsaved');
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => void flush(), delayMs);
  });

  return {
    flush,
    async stop() {
      unsubscribe();
      await flush();
    },
  };
}
