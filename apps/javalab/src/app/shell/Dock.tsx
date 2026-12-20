/**
 * A collapsible side dock (J22), styled like SysDraw's side panels. Open: a header with the
 * dock's title and a "hide" icon button, above the content. Collapsed: the content stays mounted
 * (its state survives) but hidden, and a thin rail at the dock's own screen edge shows a "show"
 * button, one icon button per section (each reopens the dock) and the title written vertically.
 */
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';

export interface DockSection {
  /** e.g. "Projects": the rail button reads "Show Projects". */
  label: string;
  icon: LucideIcon;
}

const railBtn =
  'flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer';

const headerBtn =
  'inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer';

export function Dock({
  side,
  label,
  title,
  sections = [],
  shortcut,
  open,
  onToggle,
  children,
}: {
  side: 'left' | 'right';
  /** Names the dock in the controls: "Hide <label>" / "Show <label>". */
  label: string;
  /** Shown in the header and, vertically, on the collapsed rail. */
  title: string;
  /** Icon buttons on the collapsed rail (each reopens the dock). */
  sections?: readonly DockSection[];
  /** Key label for the tooltips, e.g. "Ctrl/⌘+Alt+←". */
  shortcut?: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  const hideRef = useRef<HTMLButtonElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  useCollapseFocus(open, hideRef, showRef);
  const regionId = `dock-region-${side}`;
  const keys = shortcut ? ` (${shortcut})` : '';
  const HideIcon = side === 'left' ? PanelLeftClose : PanelRightClose;
  const ShowIcon = side === 'left' ? PanelLeftOpen : PanelRightOpen;
  const edge = side === 'left' ? 'border-r' : 'border-l';

  return (
    <div data-testid={`dock-${side}`} data-open={open} className="flex min-h-0 shrink-0">
      {!open && (
        <nav
          aria-label={`Collapsed ${label}`}
          data-testid={`dock-rail-${side}`}
          className={`flex w-10 shrink-0 flex-col items-center gap-1 ${edge} border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2`}
        >
          <button
            ref={showRef}
            type="button"
            data-testid={`dock-toggle-${side}`}
            className={railBtn}
            onClick={() => onToggle(true)}
            aria-label={`Show ${label}`}
            aria-expanded={false}
            aria-controls={regionId}
            title={`Show ${title}${keys}`}
          >
            <ShowIcon size={15} aria-hidden />
          </button>
          {sections.map(({ label: name, icon: Icon }) => (
            <button
              key={name}
              type="button"
              className={railBtn}
              onClick={() => onToggle(true)}
              aria-label={`Show ${name}`}
              aria-expanded={false}
              aria-controls={regionId}
              title={`Show ${name}${keys}`}
            >
              <Icon size={15} aria-hidden />
            </button>
          ))}
          <span
            aria-hidden
            className="mt-1.5 text-[11px] font-medium text-[var(--text-muted)] [writing-mode:vertical-rl]"
          >
            {title}
          </span>
        </nav>
      )}
      <div
        id={regionId}
        hidden={!open}
        className={
          open
            ? `flex min-h-0 flex-col ${edge} border-[var(--border-hairline)] bg-[var(--bg-elevated)]`
            : 'hidden'
        }
      >
        <div className="flex h-9 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3">
          <h2 className="truncate text-xs font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {title}
          </h2>
          <button
            ref={hideRef}
            type="button"
            data-testid={`dock-hide-${side}`}
            className={headerBtn}
            onClick={() => onToggle(false)}
            aria-label={`Hide ${label}`}
            aria-expanded
            aria-controls={regionId}
            title={`Hide ${title}${keys}: gives Coding and Workflow more room`}
          >
            <HideIcon size={14} aria-hidden />
          </button>
        </div>
        <div className="flex min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

/**
 * Keeps keyboard focus when the dock collapses or expands: the button that was clicked goes away,
 * so focus moves to the one that undoes it (only if focus was actually lost).
 */
function useCollapseFocus(
  open: boolean,
  hideRef: RefObject<HTMLButtonElement | null>,
  showRef: RefObject<HTMLButtonElement | null>,
) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const active = document.activeElement;
    const lost =
      !active || active === document.body || !active.isConnected || !!active.closest('[hidden]');
    if (lost) (open ? hideRef : showRef).current?.focus();
  }, [open, hideRef, showRef]);
}
