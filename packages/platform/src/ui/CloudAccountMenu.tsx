/**
 * Compact top-bar account + cloud sync indicator.
 * Renders nothing when cloud auth is unconfigured so local/offline tests stay clean.
 */
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, User } from 'lucide-react';
import { useState } from 'react';
import { useStore } from 'zustand';
import {
  AUTH_PROVIDER_LABELS,
  type CloudAuthController,
  type CloudAuthProvider,
  type CloudSyncSnapshot,
  type SyncedStorageAdapter,
} from '../cloud';
import { Dialog } from './Dialog';
import * as ui from './styles';

export interface CloudAccountMenuProps {
  auth: CloudAuthController;
  sync?: SyncedStorageAdapter | undefined;
}

const SYNC_DOT: Record<CloudSyncSnapshot['status'], string> = {
  guest: 'bg-slate-400',
  idle: 'bg-slate-400',
  syncing: 'animate-pulse bg-amber-400',
  synced: 'bg-emerald-500',
  offline: 'bg-slate-400',
  error: 'bg-red-500',
};

const SYNC_LABEL: Record<CloudSyncSnapshot['status'], string> = {
  guest: 'Local only',
  idle: 'Ready',
  syncing: 'Syncing…',
  synced: 'Cloud synced',
  offline: 'Offline (saved locally)',
  error: 'Sync error (saved locally)',
};

function SyncDot({ sync }: { sync: SyncedStorageAdapter }) {
  const snap = useStore(sync.status);
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${SYNC_DOT[snap.status]}`}
      title={snap.error ? `${SYNC_LABEL[snap.status]}: ${snap.error}` : SYNC_LABEL[snap.status]}
      aria-hidden
    />
  );
}

function SyncDetails({
  sync,
  onSyncNow,
  syncing,
}: {
  sync: SyncedStorageAdapter;
  onSyncNow: () => void;
  syncing: boolean;
}) {
  const snap = useStore(sync.status);
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
          {snap.status === 'offline' || snap.status === 'error' ? (
            <CloudOff size={14} aria-hidden />
          ) : (
            <Cloud size={14} aria-hidden />
          )}
          {SYNC_LABEL[snap.status]}
        </span>
        <button
          type="button"
          className={ui.button}
          disabled={syncing || snap.status === 'syncing'}
          onClick={onSyncNow}
        >
          <RefreshCw size={12} aria-hidden />
          {syncing ? 'Syncing…' : 'Sync now'}
        </button>
      </div>
      {snap.lastSyncedAt && (
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          Last synced {new Date(snap.lastSyncedAt).toLocaleTimeString()}
        </p>
      )}
      {snap.error && (
        <p role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
          {snap.error}
        </p>
      )}
    </div>
  );
}

export function CloudAccountMenu({ auth, sync }: CloudAccountMenuProps) {
  const state = useStore(auth.store);
  const [open, setOpen] = useState(false);
  const [busyProvider, setBusyProvider] = useState<CloudAuthProvider | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);

  if (state.status === 'unconfigured' || state.status === 'loading') {
    return null;
  }

  const handleSignIn = async (provider: CloudAuthProvider) => {
    setBusyProvider(provider);
    try {
      await auth.signIn(provider, typeof window !== 'undefined' ? window.location.href : undefined);
    } finally {
      setBusyProvider(null);
    }
  };

  if (state.status !== 'allowed' || !state.user) {
    return (
      <>
        <button
          type="button"
          data-testid="cloud-signin-btn"
          className={ui.button}
          onClick={() => setOpen(true)}
          title="Sign in to sync workspaces across devices and share read-only links"
        >
          <LogIn size={13} aria-hidden />
          <span>Sign in</span>
        </button>
        {open && (
          <Dialog title="Sign in to cloud sync" onClose={() => setOpen(false)} testId="cloud-signin-dialog">
            <div className="space-y-3 p-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Your local boards work offline right away. Sign in to sync workspaces across devices
                and create read-only share links.
              </p>
              <div className="flex flex-col gap-2">
                {state.enabledProviders.map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    data-testid={`dialog-auth-provider-${provider}`}
                    disabled={busyProvider !== null}
                    onClick={() => void handleSignIn(provider)}
                    className="flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    {busyProvider === provider
                      ? `Redirecting to ${AUTH_PROVIDER_LABELS[provider]}…`
                      : `Continue with ${AUTH_PROVIDER_LABELS[provider]}`}
                  </button>
                ))}
              </div>
              {state.error && (
                <p role="alert" className="text-red-600 dark:text-red-400">
                  {state.error}
                </p>
              )}
            </div>
          </Dialog>
        )}
      </>
    );
  }

  const label = state.user.displayName ?? state.user.email ?? 'Account';

  return (
    <>
      <button
        type="button"
        data-testid="cloud-account-btn"
        className={ui.button}
        onClick={() => setOpen(true)}
        title={`Signed in as ${state.user.email ?? label}`}
      >
        {sync ? <SyncDot sync={sync} /> : <User size={13} aria-hidden />}
        <span className="max-w-28 truncate">{label}</span>
      </button>
      {open && (
        <Dialog title="Cloud account & sync" onClose={() => setOpen(false)} testId="cloud-account-dialog">
          <div className="space-y-4 p-4 text-xs">
            <div className="flex items-center gap-3">
              {state.user.avatarUrl ? (
                <img
                  src={state.user.avatarUrl}
                  alt=""
                  className="h-9 w-9 rounded-full border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  <User size={16} aria-hidden />
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900 dark:text-slate-100">
                  {state.user.displayName ?? 'Signed in'}
                </div>
                {state.user.email && (
                  <div className="truncate text-slate-500 dark:text-slate-400">
                    {state.user.email}
                  </div>
                )}
              </div>
            </div>

            {sync && (
              <SyncDetails
                sync={sync}
                syncing={syncingNow}
                onSyncNow={() => {
                  setSyncingNow(true);
                  void sync.syncNow().finally(() => setSyncingNow(false));
                }}
              />
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button type="button" className={ui.button} onClick={() => setOpen(false)}>
                Close
              </button>
              <button
                type="button"
                className={ui.button}
                onClick={() => {
                  setOpen(false);
                  void auth.signOut();
                }}
              >
                <LogOut size={13} aria-hidden />
                Sign out
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
