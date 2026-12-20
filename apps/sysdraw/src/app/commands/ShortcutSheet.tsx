/** S21: the keyboard shortcut sheet ("?"), rendered from `shortcutSheet()`. */
import { Dialog } from '../ui/Dialog';
import { shortcutSheet } from './shortcuts';

export function ShortcutSheet({ onClose }: { onClose: () => void }) {
  const groups = shortcutSheet();
  return (
    <Dialog title="Keyboard shortcuts" onClose={onClose} testId="shortcut-sheet">
      <div className="grid gap-6 p-4 sm:grid-cols-2">
        {groups.map((g) => (
          <section
            key={g.title}
            aria-label={g.title}
            className={g.title === 'Canvas' ? 'sm:row-span-2' : ''}
          >
            <h3 className="mb-2.5 text-xs font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              {g.title}
            </h3>
            <dl className="space-y-1.5 text-xs">
              {g.rows.map((r) => (
                <div
                  key={`${r.keys}-${r.label}`}
                  className="flex items-baseline justify-between gap-3 py-0.5"
                >
                  <dt className="text-[var(--text-secondary)]">{r.label}</dt>
                  <dd className="shrink-0">
                    <kbd className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)]">
                      {r.keys}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 px-4 py-2.5 text-xs text-[var(--text-muted)]">
        On macOS use ⌘ where it says Ctrl. Board and sidebar shortcuts are ignored while typing in a
        field (Ctrl/⌘+K, Ctrl/⌘+J, and Ctrl/⌘+S work anywhere).
      </p>
    </Dialog>
  );
}
