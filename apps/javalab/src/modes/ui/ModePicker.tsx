/** What to start a mode on: a searchable list (lessons, quizzes, debug items, exercises, problems). */
import { useMemo, useState } from 'react';
import { uiClasses } from '@repo/platform/ui';
import type { ModeItem } from '../catalog';
import type { JavaLabModeController } from '../types';

export function ModePicker({
  mode,
  items,
  done,
  onPick,
  onCancel,
  extra,
}: {
  mode: JavaLabModeController;
  items: readonly ModeItem[];
  /** Ids already finished (marked ✓). */
  done: ReadonlySet<string>;
  onPick(item: ModeItem): void;
  onCancel(): void;
  /** A first button above the list (e.g. Predict's "Start practising"). */
  extra?: { label: string; onClick(): void } | undefined;
}) {
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((i) => {
      const text = `${i.title} ${i.subtitle} ${i.id}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [items, query]);
  return (
    <div data-testid="mode-picker" data-mode={mode.id} className="flex flex-col gap-2 text-xs">
      <p className="text-slate-600 dark:text-slate-300">
        {mode.description} <span className="text-slate-500">Success: {mode.success}</span>
      </p>
      {extra && (
        <button type="button" className={uiClasses.primary} onClick={extra.onClick}>
          {extra.label}
        </button>
      )}
      <input
        type="search"
        aria-label="Search"
        placeholder="Search…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={uiClasses.field}
      />
      {items.length === 0 ? (
        <p className="text-slate-500">Nothing to start in this mode yet.</p>
      ) : shown.length === 0 ? (
        <p role="status" className="text-slate-500">
          Nothing matches “{query.trim()}”.{' '}
          <button type="button" className="underline" onClick={() => setQuery('')}>
            Clear the search
          </button>
        </p>
      ) : (
        <ul aria-label="Items" className="flex max-h-96 flex-col gap-0.5 overflow-auto">
          {shown.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                data-id={i.id}
                onClick={() => onPick(i)}
                className="w-full rounded px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                <span className="font-medium whitespace-pre-wrap">
                  {done.has(i.id) ? '✓ ' : ''}
                  {i.title}
                </span>
                <span className="block text-[11px] text-slate-500">{i.subtitle}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <button type="button" className={uiClasses.button} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
