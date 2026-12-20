/**
 * Palette: Lessons, Patterns, LLD problems and Sandbox. Lists come from the registry with a
 * search box and one filter per section (track, category, level). An LLD problem opens its start
 * screen (J15); lessons and patterns open in Learn mode (J20). Sandbox creates a new code board.
 */
import { useMemo, useState } from 'react';
import { uiClasses } from '@repo/platform/ui';
import {
  allPaletteItems,
  filterPaletteItems,
  PALETTE_FILTERS,
  registry as defaultRegistry,
  type JavaLabRegistry,
  type PaletteListSection,
} from '@/registry';
import type { PaletteSection } from '../prefs';
import { useWorkspace } from '../workspace';

const SECTIONS: { id: PaletteSection; label: string; empty: string }[] = [
  {
    id: 'lessons',
    label: 'Lessons',
    empty: 'No lessons yet. Add a folder under src/registry/lessons/<track>/.',
  },
  {
    id: 'patterns',
    label: 'Patterns',
    empty: 'No patterns yet. Add a folder under src/registry/patterns/.',
  },
  {
    id: 'lld',
    label: 'LLD',
    empty: 'No LLD problems yet. Add a folder under src/registry/lld/.',
  },
  { id: 'sandbox', label: 'Sandbox', empty: '' },
];

export function Palette({
  section,
  onSection,
  onError,
  onOpenProblem,
  onOpenLearn,
  registry = defaultRegistry,
}: {
  section: PaletteSection;
  onSection: (s: PaletteSection) => void;
  onError: (message: string) => void;
  /** Open an LLD problem's start screen (J15). */
  onOpenProblem?: (id: string) => void;
  /** Open a lesson or a pattern in Learn mode (J20). */
  onOpenLearn?: (kind: 'lesson' | 'pattern', id: string) => void;
  /** Tests pass their own registry. */
  registry?: JavaLabRegistry;
}) {
  const createBoard = useWorkspace((s) => s.createBoard);
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[3]!;

  return (
    <aside
      aria-label="Palette"
      data-testid="palette"
      className="flex w-60 shrink-0 flex-col gap-2.5 overflow-y-auto bg-[var(--bg-elevated)] p-2.5"
    >
      <div
        role="tablist"
        aria-label="Palette sections"
        className="grid grid-cols-4 gap-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
      >
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === section}
            onClick={() => onSection(s.id)}
            className={`rounded-md px-1 py-1 text-[11px] transition-[background-color,color] duration-150 cursor-pointer ${
              s.id === section
                ? 'bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={current.label} className="text-xs">
        {current.id === 'sandbox' ? (
          <div className="flex flex-col gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 p-3">
            <p className="leading-relaxed text-[var(--text-secondary)]">
              Write any Java 21 code, see its class diagram, then run and trace it.
            </p>
            <button
              type="button"
              className={`${uiClasses.primary} justify-center py-1.5`}
              onClick={() => {
                const r = createBoard();
                if (!r.ok) onError(r.reason);
              }}
            >
              New sandbox board
            </button>
          </div>
        ) : (
          <RegistryList
            key={current.id}
            registry={registry}
            section={current.id}
            empty={current.empty}
            onOpen={
              current.id === 'lld'
                ? onOpenProblem
                : onOpenLearn &&
                  ((id: string) =>
                    onOpenLearn(current.id === 'patterns' ? 'pattern' : 'lesson', id))
            }
          />
        )}
      </div>
    </aside>
  );
}

function RegistryList({
  registry,
  section,
  empty,
  onOpen,
}: {
  registry: JavaLabRegistry;
  section: PaletteListSection;
  empty: string;
  /** Items can be opened: LLD problems (J15), lessons and patterns in Learn mode (J20). */
  onOpen?: ((id: string) => void) | undefined;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const all = useMemo(() => allPaletteItems(registry, section), [registry, section]);
  const items = filterPaletteItems(all, { query, group });
  const filter = PALETTE_FILTERS[section];

  if (all.length === 0) return <p className="text-slate-500 dark:text-slate-400">{empty}</p>;
  return (
    <div className="flex flex-col gap-1.5">
      <input
        type="search"
        aria-label="Search"
        placeholder="Search…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={uiClasses.field}
      />
      <select
        aria-label={filter.label}
        value={group}
        onChange={(e) => setGroup(e.target.value)}
        className={uiClasses.field}
      >
        <option value="">All</option>
        {filter.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {items.length === 0 ? (
        <p className="px-1 text-[var(--text-muted)]">Nothing matches.</p>
      ) : (
        <ul aria-label="Items" className="flex flex-col gap-1">
          {items.map((item) => (
            <li
              key={item.id}
              data-id={item.id}
              title={item.id}
              className="rounded-lg border border-transparent px-2 py-1.5 hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] transition-[background-color,border-color] duration-150"
            >
              {onOpen ? (
                <button
                  type="button"
                  className="w-full text-left cursor-pointer"
                  onClick={() => onOpen(item.id)}
                  title={`Open ${item.title}`}
                >
                  <div className="font-medium text-[var(--text-primary)]">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {item.subtitle}
                  </div>
                </button>
              ) : (
                <>
                  <div className="font-medium text-[var(--text-primary)]">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {item.subtitle}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
