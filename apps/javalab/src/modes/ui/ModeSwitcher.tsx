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
    <label className="flex items-center gap-1.5 text-xs" title={active?.description}>
      <span className="text-slate-500">Mode</span>
      <select
        aria-label="Mode"
        data-testid="mode-switcher"
        value={current}
        onChange={(e) => onPick(e.target.value as ModeId)}
        className="rounded border border-slate-300 bg-white px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-900"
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
