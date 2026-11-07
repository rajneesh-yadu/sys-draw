/**
 * Mount JavaLab into any element — used by the host (at /javalab) and by main.tsx (standalone
 * dev). Opens JavaLab's workspace in the shared database (scope 'javalab'), opens the board named
 * in the URL (`/javalab/board/<id>`) if it exists, then autosaves. Returns an unmount function.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createDexieAdapter, type StorageAdapter } from '@repo/platform';
import { ErrorBoundary } from '@repo/platform/ui';
import { decodeWorkspace, STORAGE_SCOPE } from '@/core';
import { loadPrefs } from './prefs';
import { basePath, boardIdFromPath } from './routes';
import { AppShell, type ShellRunner } from './shell';
import {
  createWorkspaceStore,
  openWorkspace,
  WorkspaceContext,
  type Autosave,
  type ModeServices,
  type WorkspaceStore,
} from './workspace';
import './index.css';

export interface MountOptions {
  /** Storage to use (tests); default: the shared IndexedDB, scope 'javalab'. */
  adapter?: StorageAdapter;
  delayMs?: number | undefined;
  /** Runner client/monitor (tests); default: the local runner at 127.0.0.1:7071. */
  runner?: ShellRunner;
  /** Mode and progress services (tests); default: progress in localStorage, the real clock. */
  modes?: ModeServices;
}

export async function mount(el: HTMLElement, options: MountOptions = {}): Promise<() => void> {
  const { pathname } = window.location;
  const base = basePath(pathname);
  const preferBoardId = boardIdFromPath(pathname);
  const cleanups: (() => void)[] = [];
  let store: WorkspaceStore;
  let autosave: Autosave | undefined;

  try {
    const adapter = options.adapter ?? createDexieAdapter(undefined, { scope: STORAGE_SCOPE });
    const session = await openWorkspace(adapter, { preferBoardId, delayMs: options.delayMs });
    store = session.store;
    autosave = session.autosave;
    if (session.warnings.length > 0) {
      console.warn('[javalab] Loaded with warnings (originals backed up):', session.warnings);
    }
    const flushNow = () => void session.autosave.flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushNow);
    cleanups.push(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushNow);
    });
  } catch (e) {
    // IndexedDB unavailable (e.g. some private modes): run without saving rather than not at all.
    console.error('[javalab] Saving is unavailable in this browser:', e);
    const decoded = decodeWorkspace(null);
    store = createWorkspaceStore(decoded);
    store.getState().setSaveState('off');
  }

  const root = createRoot(el);
  root.render(
    <StrictMode>
      <ErrorBoundary name="JavaLab" app="javalab">
        <WorkspaceContext.Provider value={store}>
          <AppShell
            base={base}
            initialPrefs={loadPrefs()}
            {...(options.runner ? { runner: options.runner } : {})}
            {...(options.modes ? { modes: options.modes } : {})}
          />
        </WorkspaceContext.Provider>
      </ErrorBoundary>
    </StrictMode>,
  );

  let unmounted = false;
  return () => {
    if (unmounted) return;
    unmounted = true;
    for (const c of cleanups) c();
    void autosave?.stop();
    root.unmount();
  };
}
