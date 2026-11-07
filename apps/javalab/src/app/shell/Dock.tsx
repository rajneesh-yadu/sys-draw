/**
 * A collapsible side dock (J22). The collapse control is a thin strip on the dock's inner edge
 * (the side facing the centre); collapsing hides the content (kept mounted, so its state
 * survives) and leaves only that strip, now at the screen edge, as the reopen control.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

export function Dock({
  side,
  label,
  open,
  onToggle,
  children,
}: {
  side: 'left' | 'right';
  /** Names the dock in the control: "Collapse <label>" / "Open <label>". */
  label: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  // Left dock: [content][strip]. Right dock: [strip][content]. The strip is the inner edge.
  const pointsToOuterEdge = side === 'left' ? ChevronLeft : ChevronRight;
  const pointsToCentre = side === 'left' ? ChevronRight : ChevronLeft;
  const Icon = open ? pointsToOuterEdge : pointsToCentre;
  const strip = (
    <button
      type="button"
      data-testid={`dock-toggle-${side}`}
      aria-label={`${open ? 'Collapse' : 'Open'} ${label}`}
      aria-expanded={open}
      title={`${open ? 'Collapse' : 'Open'} ${label}`}
      onClick={() => onToggle(!open)}
      className={`flex w-4 shrink-0 items-center justify-center text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 ${
        side === 'left' ? 'border-r' : 'border-l'
      } border-slate-200 dark:border-slate-800`}
    >
      <Icon size={12} aria-hidden />
    </button>
  );
  return (
    <div data-testid={`dock-${side}`} data-open={open} className="flex min-h-0 shrink-0">
      {side === 'right' && strip}
      <div className={open ? 'flex min-h-0' : 'hidden'}>{children}</div>
      {side === 'left' && strip}
    </div>
  );
}
