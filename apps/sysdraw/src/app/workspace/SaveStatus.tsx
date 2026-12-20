/** "Saved" / "Saving…" / "Save failed" indicator, driven by the autosave status store. */
import { useStore } from 'zustand';
import type { Autosave } from '@/persistence';

const TEXT = {
  saved: 'Saved',
  pending: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Save failed',
};

export function SaveStatus({ autosave }: { autosave: Autosave }) {
  const s = useStore(autosave.status);
  return (
    <button
      type="button"
      data-testid="save-status"
      data-state={s.state}
      title={s.error ?? (s.lastSavedAt ? `Last saved ${s.lastSavedAt}` : 'Saved in this browser')}
      onClick={() => void autosave.flush()}
      className={`rounded-md px-1.5 py-1 text-xs transition-colors duration-150 cursor-pointer ${
        s.state === 'error'
          ? 'bg-[var(--status-danger-bg)] font-medium text-[var(--status-danger)]'
          : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
      }`}
    >
      {TEXT[s.state]}
    </button>
  );
}
