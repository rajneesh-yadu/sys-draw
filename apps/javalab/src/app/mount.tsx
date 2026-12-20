/**
 * Mount JavaLab into any element — used by the host (at /javalab) and by main.tsx (standalone
 * dev). Opens JavaLab's workspace in the shared database (scope 'javalab'), opens the board named
 * in the URL (`/javalab/board/<id>`) if it exists, then autosaves. Supports optional Supabase
 * cloud sync, owner-only auth gating, and `/javalab/share/<slug>` read-only viewing.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createDexieAdapter,
  createSyncedStorageAdapter,
  fetchPublicSharedBoard,
  type StorageAdapter,
} from '@repo/platform';
import { CloudAuthGate, ErrorBoundary } from '@repo/platform/ui';
import { decodeWorkspace, STORAGE_SCOPE } from '@/core';
import { initJavaLabCloud } from './cloud';
import { applyJavaLabDeepLink } from './deep-link';
import { loadPrefs } from './prefs';
import { basePath, boardIdFromPath, shareSlugFromPath } from './routes';
import { SharedJavaLabView } from './SharedJavaLabView';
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
  const shareSlug = shareSlugFromPath(pathname);
  const cleanups: (() => void)[] = [];

  const cloud = options.adapter ? undefined : await initJavaLabCloud();
  if (cloud) cleanups.push(() => cloud.auth.dispose());

  // Read-only shared board route: `/javalab/share/<slug>`
  if (shareSlug && cloud) {
    const shared = cloud.backend ? await fetchPublicSharedBoard(cloud.backend, shareSlug) : null;
    const workspaceHref = base || '/';
    if (shared && shared.appScope === 'javalab') {
      const decoded = decodeWorkspace({
        workspace: {
          schemaVersion: shared.schemaVersion,
          projects: [
            {
              id: 'proj_shared',
              name: 'Shared',
              boardIds: [shared.id],
              createdAt: shared.updatedAt,
              updatedAt: shared.updatedAt,
            },
          ],
        },
        boards: [{ id: shared.id, board: shared.doc, layout: shared.layout }],
        ui: { activeBoardId: shared.id },
      });
      const sharedStore = createWorkspaceStore({
        data: decoded.data,
        activeBoardId: decoded.activeBoardId,
      });
      sharedStore.getState().setSaveState('off');

      const root = createRoot(el);
      root.render(
        <StrictMode>
          <ErrorBoundary name="JavaLab" app="javalab">
            <CloudAuthGate
              auth={cloud.auth}
              appTitle="JavaLab"
              subtitle="Sign in with an invited account to view this shared LLD design."
            >
              <WorkspaceContext.Provider value={sharedStore}>
                <SharedJavaLabView
                  base={base}
                  shared={shared}
                  cloud={cloud}
                  initialPrefs={loadPrefs()}
                  {...(options.runner ? { runner: options.runner } : {})}
                  {...(options.modes ? { modes: options.modes } : {})}
                />
              </WorkspaceContext.Provider>
            </CloudAuthGate>
          </ErrorBoundary>
        </StrictMode>,
      );
      return () => {
        for (const c of cleanups) c();
        root.unmount();
      };
    }

    const root = createRoot(el);
    root.render(
      <StrictMode>
        <ErrorBoundary name="JavaLab" app="javalab">
          <CloudAuthGate auth={cloud.auth} appTitle="JavaLab">
            <div className="flex h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center text-slate-800 dark:bg-slate-950 dark:text-slate-100">
              <h1 className="text-base font-semibold">Shared board unavailable</h1>
              <p className="max-w-md text-xs text-slate-600 dark:text-slate-400">
                This link may have been revoked, does not exist, or requires an invited account.
              </p>
              <a
                href={workspaceHref}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-700"
              >
                Open JavaLab workspace
              </a>
            </div>
          </CloudAuthGate>
        </ErrorBoundary>
      </StrictMode>,
    );
    return () => {
      for (const c of cleanups) c();
      root.unmount();
    };
  }

  let store: WorkspaceStore;
  let autosave: Autosave | undefined;

  try {
    let adapter: StorageAdapter;
    if (options.adapter) {
      adapter = options.adapter;
    } else {
      const local = createDexieAdapter(undefined, { scope: STORAGE_SCOPE });
      if (cloud) {
        const synced = createSyncedStorageAdapter(local, cloud.backend, {
          scope: 'javalab',
          auth: cloud.auth,
        });
        cloud.sync = synced;
        cleanups.push(() => synced.stop());
        adapter = synced;
      } else {
        adapter = local;
      }
    }

    const session = await openWorkspace(adapter, { preferBoardId, delayMs: options.delayMs });
    store = session.store;
    autosave = session.autosave;
    if (!preferBoardId && window.location.search) {
      applyJavaLabDeepLink(window.location.search, store);
    }
    if (session.warnings.length > 0) {
      console.warn('[javalab] Loaded with warnings (originals backed up):', session.warnings);
    }
    const flushNow = () => {
      void session.autosave.flush().then(() => cloud?.sync?.flush());
    };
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

  const shell = (
    <WorkspaceContext.Provider value={store}>
      <AppShell
        base={base}
        initialPrefs={loadPrefs()}
        {...(cloud ? { cloud } : {})}
        {...(autosave
          ? {
              onBeforeShare: async () => {
                await autosave?.flush();
                await cloud?.sync?.flush();
              },
            }
          : {})}
        {...(options.runner ? { runner: options.runner } : {})}
        {...(options.modes ? { modes: options.modes } : {})}
      />
    </WorkspaceContext.Provider>
  );

  const root = createRoot(el);
  root.render(
    <StrictMode>
      <ErrorBoundary name="JavaLab" app="javalab">
        {cloud ? (
          <CloudAuthGate
            auth={cloud.auth}
            appTitle="JavaLab"
            subtitle="Java Internals, Design Patterns & LLD Workbench. Sign in with an invited account to continue."
          >
            {shell}
          </CloudAuthGate>
        ) : (
          shell
        )}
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
