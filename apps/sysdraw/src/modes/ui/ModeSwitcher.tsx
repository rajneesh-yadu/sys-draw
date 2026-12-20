/** Top-bar mode switcher: every registered mode, on any board. */
import { useWorkspaceStore, useWorkspaceStoreApi } from '@/store';
import { setBoardMode } from '../board-actions';
import { modes } from '../registry';
import type { ModeId } from '../types';

export function ModeSwitcher() {
  const ws = useWorkspaceStoreApi();
  const mode = useWorkspaceStore((s) => s.data.boards[s.activeBoardId]?.mode ?? 'sandbox');
  const list = modes.list();
  const current = list.find((m) => m.id === mode);
  return (
    <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
      <span className="hidden 2xl:inline">Mode</span>
      <select
        data-testid="board-mode"
        value={mode}
        title={current?.description}
        onChange={(e) => setBoardMode(ws, e.target.value as ModeId)}
        className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus-visible:border-[var(--accent)] focus-visible:outline-none transition-[border-color] duration-150 cursor-pointer"
      >
        {list.map((m) => (
          <option key={m.id} value={m.id} title={m.description}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
  );
}
