/**
 * Palette: Lessons, Patterns, LLD problems and Sandbox. The lists come from the registry
 * (J03 onward); in J01 only Sandbox does something — it creates a new code board.
 */
import { uiClasses } from '@repo/platform/ui';
import type { PaletteSection } from '../prefs';
import { useWorkspace } from '../workspace';

const SECTIONS: { id: PaletteSection; label: string; empty: string }[] = [
  {
    id: 'lessons',
    label: 'Lessons',
    empty: 'No lessons yet. Core Java and OOP lessons arrive with the registry (J03, J16).',
  },
  {
    id: 'patterns',
    label: 'Patterns',
    empty: 'No patterns yet. The design pattern catalog starts with Strategy (J03, J18).',
  },
  {
    id: 'lld',
    label: 'LLD',
    empty: 'No LLD problems yet. "Design a parking lot" comes first (J03, J15).',
  },
  { id: 'sandbox', label: 'Sandbox', empty: '' },
];

export function Palette({
  section,
  onSection,
  onError,
}: {
  section: PaletteSection;
  onSection: (s: PaletteSection) => void;
  onError: (message: string) => void;
}) {
  const createBoard = useWorkspace((s) => s.createBoard);
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[3]!;

  return (
    <aside
      aria-label="Palette"
      data-testid="palette"
      className="flex w-56 shrink-0 flex-col gap-2 border-r border-slate-200 p-2 dark:border-slate-800"
    >
      <div role="tablist" aria-label="Palette sections" className="grid grid-cols-4 gap-0.5">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === section}
            onClick={() => onSection(s.id)}
            className={`rounded px-1 py-1 text-[11px] ${
              s.id === section
                ? 'bg-slate-200 font-medium dark:bg-slate-800'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={current.label} className="text-xs">
        {current.id === 'sandbox' ? (
          <div className="flex flex-col gap-2">
            <p className="text-slate-600 dark:text-slate-300">
              Write any Java 21 code, see its class diagram, then run and trace it.
            </p>
            <button
              type="button"
              className={uiClasses.primary}
              onClick={() => {
                const r = createBoard();
                if (!r.ok) onError(r.reason);
              }}
            >
              New sandbox board
            </button>
          </div>
        ) : (
          <p className="text-slate-500 dark:text-slate-400">{current.empty}</p>
        )}
      </div>
    </aside>
  );
}
