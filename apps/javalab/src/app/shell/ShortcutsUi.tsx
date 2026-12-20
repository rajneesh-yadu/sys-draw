/** Keyboard shortcut components (J21): the window listener and the help list. */
import { useEffect, type ReactNode } from 'react';
import {
  formatKeys,
  isMacPlatform,
  SHORTCUTS,
  ShortcutsContext,
  type ShortcutDef,
  type ShortcutGroup,
  type ShortcutRegistry,
} from './shortcuts';

/** Provides the registry and listens on the window while mounted. */
export function ShortcutsProvider({
  registry,
  children,
}: {
  registry: ShortcutRegistry;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => registry.dispatch(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [registry]);
  return <ShortcutsContext.Provider value={registry}>{children}</ShortcutsContext.Provider>;
}

/** The shortcuts list for the help dialog, grouped, written for this platform. */
export function ShortcutsHelp({ mac = isMacPlatform() }: { mac?: boolean }) {
  const groups = new Map<ShortcutGroup, ShortcutDef[]>();
  for (const d of SHORTCUTS) {
    if (/^predict\.option\.[2-9]$/.test(d.id)) continue; // one row for 1–9
    groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
  }
  return (
    <div data-testid="shortcuts-help" className="grid gap-5 p-4 text-xs sm:grid-cols-2">
      {[...groups].map(([group, defs]) => (
        <section key={group} aria-labelledby={`shortcuts-${group}`}>
          <h3
            id={`shortcuts-${group}`}
            className="mb-2 text-xs font-semibold tracking-[-0.01em] text-[var(--text-primary)]"
          >
            {group}
          </h3>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1.5">
            {defs.map((d) => (
              <div key={d.id} className="contents">
                <dt>
                  <kbd className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)]">
                    {d.id === 'predict.option.1' ? '1 … 9' : formatKeys(d.keys, mac)}
                  </kbd>
                </dt>
                <dd className="text-[var(--text-secondary)]">{d.label}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="border-t border-[var(--border-hairline)] pt-3 text-[var(--text-muted)] sm:col-span-2">
        Run and player keys, Ctrl/⌘+J and Alt+1…7 also work while typing in the editor; the panel,
        split and tab-order keys and the others only when the focus is outside a text field or
        dialog.
      </p>
    </div>
  );
}
