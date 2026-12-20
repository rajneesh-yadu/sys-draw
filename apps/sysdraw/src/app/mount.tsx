/**
 * M01: mount SysDraw into any element — used by the host app (at /sysdraw) and by main.tsx
 * (standalone dev). Loads (and migrates) the saved workspace before the first render, then
 * autosaves. Supports optional Supabase cloud sync, owner-only auth gating, and read-only
 * `/sysdraw/share/<slug>` board viewing. Returns an unmount function.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createSyncedStorageAdapter,
  fetchPublicSharedBoard,
  type StoredWorkspace,
} from '@repo/platform';
import { CloudAuthGate } from '@repo/platform/ui';
import {
  createDexieAdapter,
  openWorkspace,
  parseSaveFile,
  toWorkspaceData,
  type Autosave,
} from '@/persistence';
import { boardStore, workspaceStore } from '@/store';
import { initSysDrawCloud, shareSlugFromPath, sysdrawBasePath } from './auth/cloud';
import { SharedSysDrawView } from './auth/SharedSysDrawView';
import { applySysDrawDeepLink } from './deep-link';
import { AppShell } from './index';
import { ErrorBoundary } from './layout/ErrorBoundary';

function hydrateStoreFromStored(stored: StoredWorkspace): void {
  const layouts: Record<string, unknown> = {};
  for (const b of stored.boards) {
    if (b.layout !== undefined) layouts[b.id] = b.layout;
  }
  const parsed = parseSaveFile(
    {
      ...stored.workspace,
      format: 'sysdraw',
      kind: 'workspace',
      boards: stored.boards.map((b) => b.board),
      layouts,
    },
    { lenient: true },
  );
  if (parsed.ok) {
    workspaceStore.getState().replace(toWorkspaceData(parsed.value.file), stored.ui?.activeBoardId);
  }
}

export async function mount(el: HTMLElement): Promise<() => void> {
  const cleanups: (() => void)[] = [];
  const cloud = await initSysDrawCloud();
  cleanups.push(() => cloud.auth.dispose());

  const base = sysdrawBasePath(window.location.pathname);
  const workspaceHref = base || '/';
  const shareSlug = shareSlugFromPath(window.location.pathname);

  // Read-only shared board route: `/sysdraw/share/<slug>`
  if (shareSlug) {
    const shared = cloud.backend ? await fetchPublicSharedBoard(cloud.backend, shareSlug) : null;
    if (shared && shared.appScope === 'sysdraw') {
      const parsed = parseSaveFile(
        {
          format: 'sysdraw',
          kind: 'board',
          schemaVersion: shared.schemaVersion,
          boards: [shared.doc],
          layouts: shared.layout ? { [shared.id]: shared.layout } : {},
        },
        { lenient: true },
      );
      if (parsed.ok) {
        workspaceStore.getState().replace(toWorkspaceData(parsed.value.file), shared.id);
        const root = createRoot(el);
        root.render(
          <StrictMode>
            <ErrorBoundary name="SysDraw">
              <CloudAuthGate
                auth={cloud.auth}
                appTitle="SysDraw"
                subtitle="Sign in with an invited account to view this shared design."
              >
                <SharedSysDrawView shared={shared} cloud={cloud} workspaceHref={workspaceHref} />
              </CloudAuthGate>
            </ErrorBoundary>
          </StrictMode>,
        );
        return () => {
          root.unmount();
          cleanups.forEach((c) => c());
        };
      }
    }

    const root = createRoot(el);
    root.render(
      <StrictMode>
        <ErrorBoundary name="SysDraw">
          <CloudAuthGate auth={cloud.auth} appTitle="SysDraw">
            <div className="flex h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center text-slate-800 dark:bg-slate-950 dark:text-slate-100">
              <h1 className="text-base font-semibold">Shared board unavailable</h1>
              <p className="max-w-md text-xs text-slate-600 dark:text-slate-400">
                This link may have been revoked, does not exist, or requires an invited account.
              </p>
              <a
                href={workspaceHref}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-700"
              >
                Open SysDraw workspace
              </a>
            </div>
          </CloudAuthGate>
        </ErrorBoundary>
      </StrictMode>,
    );
    return () => {
      root.unmount();
      cleanups.forEach((c) => c());
    };
  }

  let autosave: Autosave | undefined;
  try {
    const local = createDexieAdapter();
    const synced = createSyncedStorageAdapter(local, cloud.backend, {
      scope: 'sysdraw',
      auth: cloud.auth,
      onRemoteHydrated: hydrateStoreFromStored,
    });
    cloud.sync = synced;
    cleanups.push(() => synced.stop());

    const session = await openWorkspace(workspaceStore, synced);
    autosave = session.autosave;
    if (session.warnings.length > 0) {
      console.warn('[sysdraw] Loaded with warnings (originals backed up):', session.warnings);
    }
    // Best effort: write pending changes when the tab is hidden or closed.
    const flushNow = () => {
      void session.autosave.flush().then(() => synced.flush());
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushNow);
    cleanups.push(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushNow);
      void session.autosave.stop();
    });
  } catch (e) {
    // IndexedDB unavailable (e.g. some private modes): run without saving rather than not at all.
    console.error('[sysdraw] Saving is unavailable in this browser:', e);
  }

  // S21: `?fixture=perf-300` opens the 300-node performance board (dev aid; e2e perf test).
  const fixture = new URLSearchParams(window.location.search).get('fixture');
  if (fixture === 'perf-300') {
    const { loadPerfFixture } = await import('./perf/fixture');
    const r = loadPerfFixture(workspaceStore, boardStore);
    if (!r.ok) console.error('[sysdraw] Could not load the perf fixture:', r.reason);
  } else if (window.location.search) {
    applySysDrawDeepLink(window.location.search, workspaceStore, boardStore);
  }

  const root = createRoot(el);
  root.render(
    <StrictMode>
      <ErrorBoundary name="SysDraw">
        <CloudAuthGate
          auth={cloud.auth}
          appTitle="SysDraw"
          subtitle="System Design, Microservices & AI Architecture Simulator. Sign in with an invited account to continue."
        >
          <AppShell {...(autosave ? { autosave } : {})} cloud={cloud} />
        </CloudAuthGate>
      </ErrorBoundary>
    </StrictMode>,
  );
  return () => {
    root.unmount();
    cleanups.forEach((c) => c());
  };
}
