/**
 * Read-only board sharing modal (enable / copy / revoke a public share link).
 */
import { Check, Copy, Globe, Link2Off } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import {
  buildShareUrl,
  publishBoardShare,
  unpublishBoardShare,
  type BoardShareState,
  type CloudAppScope,
  type CloudAuthController,
  type CloudSyncBackend,
} from '../cloud';
import { Dialog } from './Dialog';
import * as ui from './styles';

export interface ShareBoardDialogProps {
  open: boolean;
  onClose: () => void;
  auth: CloudAuthController;
  backend: CloudSyncBackend | null;
  scope: CloudAppScope;
  appPrefix: '/sysdraw' | '/javalab';
  boardId: string;
  boardName: string;
  /** Flush pending local edits to Supabase before turning on public sharing. */
  onBeforePublish?: () => Promise<void>;
}

export function ShareBoardDialog({
  open,
  onClose,
  auth,
  backend,
  scope,
  appPrefix,
  boardId,
  boardName,
  onBeforePublish,
}: ShareBoardDialogProps) {
  const authState = useStore(auth.store);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [share, setShare] = useState<BoardShareState | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const userId = authState.status === 'allowed' ? authState.user?.id ?? null : null;
  const fetchKey = open && backend && userId ? `${userId}:${scope}:${boardId}` : null;
  const loading = fetchKey !== null && loadedKey !== fetchKey;

  useEffect(() => {
    if (!fetchKey || !backend || !userId) return;
    let cancelled = false;
    void backend
      .getBoardShare(userId, scope, boardId)
      .then((res) => {
        if (!cancelled) {
          setShare(res);
          setError(null);
          setLoadedKey(fetchKey);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
          setLoadedKey(fetchKey);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchKey, backend, userId, scope, boardId]);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://labs.algokram.com';
  const shareUrl =
    share?.isPublic && share.shareSlug ? buildShareUrl(origin, appPrefix, share.shareSlug) : null;

  const handlePublish = async () => {
    if (!backend || !userId) return;
    setBusy(true);
    setError(null);
    try {
      await onBeforePublish?.();
      const next = await publishBoardShare(backend, userId, scope, boardId, share?.shareSlug);
      setShare(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleUnpublish = async () => {
    if (!backend || !userId) return;
    setBusy(true);
    setError(null);
    try {
      const next = await unpublishBoardShare(backend, userId, scope, boardId);
      setShare(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy automatically — select and copy the link manually.');
    }
  };

  return (
    <Dialog title={`Share “${boardName}”`} onClose={onClose} testId="share-board-dialog">
      <div className="space-y-4 p-4 text-xs">
        {!backend || !userId ? (
          <p className="text-slate-600 dark:text-slate-300">
            Sign in with cloud sync enabled to publish a read-only share link for this board.
          </p>
        ) : loading ? (
          <p className="text-slate-500">Checking share status…</p>
        ) : shareUrl ? (
          <>
            <div className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
              <Globe size={16} className="mt-0.5 shrink-0" aria-hidden />
              <div>
                <div className="font-medium">Read-only link is active</div>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {authState.mode === 'owner_only'
                    ? 'Private mode is active: only invited accounts can open this link until you switch to public mode.'
                    : 'Anyone with this URL can view this board read-only and clone a copy to their own workspace.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Share URL"
                data-testid="share-url-input"
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className={`${ui.field} font-mono`}
              />
              <button type="button" className={ui.primary} onClick={() => void handleCopy()}>
                {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                data-testid="share-revoke-btn"
                disabled={busy}
                className={ui.button}
                onClick={() => void handleUnpublish()}
              >
                <Link2Off size={13} aria-hidden />
                {busy ? 'Revoking…' : 'Revoke link'}
              </button>
              <button type="button" className={ui.button} onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-slate-600 dark:text-slate-300">
              Create a read-only link for this board. Viewers cannot edit your copy, and they can
              clone it into their own workspace.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className={ui.button} onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                data-testid="share-enable-btn"
                disabled={busy}
                className={ui.primary}
                onClick={() => void handlePublish()}
              >
                <Globe size={13} aria-hidden />
                {busy ? 'Creating link…' : 'Create read-only link'}
              </button>
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
