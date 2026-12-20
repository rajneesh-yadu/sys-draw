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
  guest: 'bg-[var(--text-muted)]',
  idle: 'bg-[var(--text-muted)]',
  syncing: 'animate-pulse bg-[var(--status-warn)]',
  synced: 'bg-[var(--status-ok)]',
  offline: 'bg-[var(--text-muted)]',
  error: 'bg-[var(--status-danger)]',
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
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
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
        <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
          Last synced {new Date(snap.lastSyncedAt).toLocaleTimeString()}
        </p>
      )}
      {snap.error && (
        <p role="alert" className="mt-1 text-[11px] text-[var(--status-danger)]">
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
              <p className="text-[var(--text-secondary)]">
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
                    className="flex w-full items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50 transition-[border-color,color] duration-150 cursor-pointer"
                  >
                    {busyProvider === provider
                      ? `Redirecting to ${AUTH_PROVIDER_LABELS[provider]}…`
                      : `Continue with ${AUTH_PROVIDER_LABELS[provider]}`}
                  </button>
                ))}
              </div>
              {state.error && (
                <p role="alert" className="text-[var(--status-danger)]">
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
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[background-color,border-color] duration-150 cursor-pointer"
        onClick={() => setOpen(true)}
        title={`Signed in as ${state.user.email ?? label}`}
      >
        {sync ? <SyncDot sync={sync} /> : <User size={13} aria-hidden className="text-[var(--text-muted)]" />}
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
                  className="h-9 w-9 rounded-full border border-[var(--border-hairline)]"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[var(--accent)]">
                  <User size={16} aria-hidden />
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate font-semibold text-[var(--text-primary)]">
                  {state.user.displayName ?? 'Signed in'}
                </div>
                {state.user.email && (
                  <div className="truncate text-[var(--text-muted)]">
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

            <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3">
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
