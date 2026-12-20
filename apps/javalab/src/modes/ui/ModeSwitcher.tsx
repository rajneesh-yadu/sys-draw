/** The mode switcher (header): the seven modes, the current one selected. */
import type { ModeId } from '@/core';
import type { JavaLabModeController } from '../types';

export function ModeSwitcher({
  modes,
  current,
  onPick,
}: {
  modes: readonly JavaLabModeController[];
  current: ModeId;
  onPick(mode: ModeId): void;
}) {
  const active = modes.find((m) => m.id === current);
  return (
    <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]" title={active?.description}>
      <span className="hidden 2xl:inline">Mode</span>
      <select
        aria-label="Mode"
        data-testid="mode-switcher"
        value={current}
        onChange={(e) => onPick(e.target.value as ModeId)}
        className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus-visible:border-[var(--accent)] focus-visible:outline-none transition-[border-color] duration-150 cursor-pointer"
      >
        {modes.map((m) => (
          <option key={m.id} value={m.id} title={m.description}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
  );
}
