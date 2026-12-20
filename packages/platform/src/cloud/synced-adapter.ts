/**
 * Local-first StorageAdapter & LinkStorage wrapper backed by Supabase (React-free).
 *
 * Every mutation writes to local storage (Dexie / memory) immediately for 0 ms UX,
 * then pushes asynchronously to the cloud backend whenever the user is signed in and allowed.
 * Network errors never block local saves; dirty state reconciles on the next `syncNow()`.
 */
import { createStore } from 'zustand/vanilla';
import type { Link, LinkStorage } from '../links';
import type { StorageAdapter, StorageWrite, StoredWorkspace } from '../persistence';
import type { CloudAuthController } from './auth';
import type {
  CloudAppScope,
  CloudSyncBackend,
  CloudSyncSnapshot,
  SyncedStorageAdapter,
} from './types';

export interface SyncedStorageOptions {
  scope: CloudAppScope;
  auth: CloudAuthController;
  /** Called when a background auth transition pulls newer cloud data into local storage. */
  onRemoteHydrated?: (workspace: StoredWorkspace) => void;
  /** Trigger an automatic sync when auth transitions to `'allowed'` (default true). */
  syncOnAuthChange?: boolean;
}

function isOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('timeout')
  );
}

export function createSyncedStorageAdapter(
  local: StorageAdapter & LinkStorage,
  backend: CloudSyncBackend | null,
  options: SyncedStorageOptions,
): SyncedStorageAdapter {
  const { scope, auth, onRemoteHydrated, syncOnAuthChange = true } = options;

  const activeUserId = (): string | null => {
    const s = auth.store.getState();
    return s.status === 'allowed' && s.user ? s.user.id : null;
  };

  const initialStatus = activeUserId() && backend ? 'idle' : 'guest';
  const status = createStore<CloudSyncSnapshot>()(() => ({
    status: initialStatus,
    lastSyncedAt: null,
    pendingChanges: 0,
    error: null,
  }));

  let chain: Promise<void> = Promise.resolve();
  let dirty = false;
  let stopped = false;

  function enqueue(work: (userId: string, cloud: CloudSyncBackend) => Promise<void>): void {
    if (!backend || stopped) return;
    const userId = activeUserId();
    if (!userId) {
      status.setState({ status: 'guest', error: null });
      return;
    }

    status.setState((s) => ({
      status: 'syncing',
      pendingChanges: s.pendingChanges + 1,
      error: null,
    }));

    chain = chain.then(async () => {
      if (stopped) return;
      const currentUser = activeUserId();
      if (!currentUser || !backend) {
        status.setState({ status: 'guest', pendingChanges: 0, error: null });
        return;
      }
      try {
        await work(currentUser, backend);
        status.setState((s) => {
          const remaining = Math.max(0, s.pendingChanges - 1);
          return {
            status: remaining > 0 ? 'syncing' : 'synced',
            lastSyncedAt: new Date().toISOString(),
            pendingChanges: remaining,
            error: null,
          };
        });
      } catch (e) {
        dirty = true;
        const message = e instanceof Error ? e.message : String(e);
        status.setState((s) => ({
          status: isOfflineError(e) ? 'offline' : 'error',
          pendingChanges: Math.max(0, s.pendingChanges - 1),
          error: message,
        }));
      }
    });
  }

  async function syncNow(): Promise<StoredWorkspace | null> {
    const localState = await local.read();
    const userId = activeUserId();
    if (!backend || !userId) {
      status.setState({ status: 'guest', pendingChanges: 0, error: null });
      return localState;
    }

    await chain;
    status.setState({ status: 'syncing', error: null });

    try {
      if (dirty && localState) {
        await backend.replaceWorkspace(userId, scope, {
          workspace: localState.workspace,
          boards: localState.boards,
          ui: localState.ui ?? {},
        });
        dirty = false;
        status.setState({
          status: 'synced',
          lastSyncedAt: new Date().toISOString(),
          pendingChanges: 0,
          error: null,
        });
        return localState;
      }

      const remoteState = await backend.readWorkspace(userId, scope);
      if (remoteState) {
        await local.replaceAll({
          workspace: remoteState.workspace,
          boards: remoteState.boards,
          ui: remoteState.ui ?? {},
        });
        status.setState({
          status: 'synced',
          lastSyncedAt: new Date().toISOString(),
          pendingChanges: 0,
          error: null,
        });
        return remoteState;
      }

      // Remote has no workspace yet: seed it from local if local exists.
      if (localState) {
        await backend.replaceWorkspace(userId, scope, {
          workspace: localState.workspace,
          boards: localState.boards,
          ui: localState.ui ?? {},
        });
      }
      status.setState({
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        pendingChanges: 0,
        error: null,
      });
      return localState;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      status.setState({
        status: isOfflineError(e) ? 'offline' : 'error',
        error: message,
      });
      return localState;
    }
  }

  const unsubscribeAuth = auth.store.subscribe((next, prev) => {
    if (stopped) return;
    if (next.status !== 'allowed') {
      status.setState({ status: 'guest', pendingChanges: 0, error: null });
      return;
    }
    const becameAllowed =
      prev.status !== 'allowed' || prev.user?.id !== next.user?.id;
    if (syncOnAuthChange && becameAllowed && backend) {
      void syncNow().then((hydrated) => {
        if (hydrated && !stopped) onRemoteHydrated?.(hydrated);
      });
    }
  });

  return {
    status,
    syncNow,
    async flush() {
      await chain;
    },
    stop() {
      stopped = true;
      unsubscribeAuth();
    },

    async read(): Promise<StoredWorkspace | null> {
      const userId = activeUserId();
      if (!backend || !userId) {
        return local.read();
      }
      return syncNow();
    },

    async write(change: StorageWrite): Promise<void> {
      await local.write(change);
      enqueue((userId, cloud) => cloud.writeWorkspace(userId, scope, change));
    },

    async replaceAll(state): Promise<void> {
      await local.replaceAll(state);
      enqueue((userId, cloud) => cloud.replaceWorkspace(userId, scope, state));
    },

    async backup(raw, reason): Promise<void> {
      await local.backup(raw, reason);
      enqueue((userId, cloud) => cloud.backupWorkspace(userId, scope, raw, reason));
    },

    async readLinks(): Promise<unknown[]> {
      const userId = activeUserId();
      if (!backend || !userId) return local.readLinks();
      try {
        const remoteLinks = await backend.readLinks(userId);
        if (remoteLinks.length > 0) {
          for (const raw of remoteLinks) {
            if (raw && typeof raw === 'object' && 'id' in raw) {
              await local.putLink(raw as Link);
            }
          }
          return remoteLinks;
        }
        return local.readLinks();
      } catch {
        return local.readLinks();
      }
    },

    async putLink(link: Link): Promise<void> {
      await local.putLink(link);
      enqueue((userId, cloud) => cloud.putLink(userId, link));
    },

    async removeLink(id: string): Promise<void> {
      await local.removeLink(id);
      enqueue((userId, cloud) => cloud.removeLink(userId, id));
    },
  };
}
