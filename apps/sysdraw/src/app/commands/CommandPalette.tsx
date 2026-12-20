/**
 * S21: Ctrl/⌘+K command palette — a combobox over `rankCommands`. ↑/↓ (and Home/End) move,
 * Enter runs, Escape or a click outside closes; focus returns to where it was.
 */
import { Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { rankCommands, type AppCommand } from './commands';

/** Rendered rows are capped; typing narrows the rest. */
export const MAX_VISIBLE_COMMANDS = 60;

export function CommandPalette({
  commands,
  onClose,
}: {
  commands: readonly AppCommand[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const results = useMemo(() => rankCommands(commands, query), [commands, query]);
  const visible = results.slice(0, MAX_VISIBLE_COMMANDS);
  const current = Math.min(active, Math.max(0, visible.length - 1));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => previous?.focus?.();
  }, []);

  useEffect(() => {
    list.current
      ?.querySelector(`[data-index="${current}"]`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [current]);

  const runAt = (i: number) => {
    const c = visible[i];
    if (!c || c.disabledReason) return;
    onClose();
    c.run();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive(visible.length ? (current + 1) % visible.length : 0);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive(visible.length ? (current - 1 + visible.length) % visible.length : 0);
        break;
      case 'Home':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case 'End':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setActive(Math.max(0, visible.length - 1));
        }
        break;
      case 'Enter':
        e.preventDefault();
        runAt(current);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        onClose();
        break;
      case 'Tab':
        // Single-field dialog: keep focus in the input.
        e.preventDefault();
        break;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0b101b]/55 p-4 pt-[12vh] backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        data-testid="command-palette"
        className="flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-dialog)]"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] px-3.5">
          <Search size={15} aria-hidden className="text-[var(--text-muted)]" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={visible.length ? optionId(current) : undefined}
            aria-label="Search commands and components"
            placeholder="Type a command or a component…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
          <kbd className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            Esc
          </kbd>
        </div>
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="min-h-0 flex-1 overflow-y-auto p-1.5"
        >
          {visible.map((c, i) => (
            <li
              key={c.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === current}
              aria-disabled={c.disabledReason ? true : undefined}
              data-index={i}
              data-command-id={c.id}
              onPointerMove={() => i !== current && setActive(i)}
              onClick={() => runAt(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-xs transition-colors duration-100 ${
                i === current ? 'bg-[var(--accent-tint)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
              } ${c.disabledReason ? 'cursor-not-allowed text-[var(--text-muted)] opacity-60' : ''}`}
            >
              <span className="min-w-0 flex-1 truncate font-medium">
                {c.title}
                {c.disabledReason && (
                  <span className="ml-2 font-normal text-[var(--text-muted)]">
                    — {c.disabledReason}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-[11px] text-[var(--text-muted)]">{c.group}</span>
              {c.shortcut && (
                <kbd className="shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                  {c.shortcut}
                </kbd>
              )}
            </li>
          ))}
          {visible.length === 0 && (
            <li
              className="px-3 py-6 text-center text-xs text-[var(--text-muted)]"
              role="presentation"
            >
              No commands match “{query}”.
            </li>
          )}
        </ul>
        {results.length > visible.length && (
          <p className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3.5 py-1.5 text-xs text-[var(--text-muted)]">
            {results.length - visible.length} more — keep typing to narrow down.
          </p>
        )}
      </div>
    </div>
  );
}
