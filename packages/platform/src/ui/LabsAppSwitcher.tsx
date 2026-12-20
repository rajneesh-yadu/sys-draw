/**
 * Shared top-bar brand + segmented app switcher for Algokram Labs (SysDraw & JavaLab).
 * Purely presentational: keeps the active app name inside `<h1>` for landmark/a11y parity.
 */
import { ArrowLeft } from 'lucide-react';
import type { LearningReturnLink } from '../links';

export interface LabsAppSwitcherProps {
  active: 'sysdraw' | 'javalab';
  /** Relative href to the sibling lab (e.g. '/javalab' or '/sysdraw'); null when running standalone. */
  siblingHref: string | null;
  learningReturn: LearningReturnLink | null;
}

export function LabsAppSwitcher({ active, siblingHref, learningReturn }: LabsAppSwitcherProps) {
  const isSysDraw = active === 'sysdraw';
  const activeClass =
    'm-0 inline-flex h-6 items-center rounded-md bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold tracking-[-0.015em] text-[var(--text-primary)] shadow-[var(--shadow-xs)]';
  const linkClass =
    'inline-flex h-6 items-center rounded-md px-2.5 text-xs font-medium text-[var(--text-muted)] no-underline hover:text-[var(--text-primary)] transition-colors duration-150';

  return (
    <div className="flex shrink-0 items-center gap-2.5">
      {learningReturn && (
        <a
          href={learningReturn.href}
          data-testid="back-to-learning-link"
          title={learningReturn.label}
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 text-xs font-medium text-[var(--accent)] no-underline hover:bg-[var(--accent)]/15 transition-[background-color,border-color] duration-150"
        >
          <ArrowLeft size={12} aria-hidden />
          <span className="max-w-36 truncate">{learningReturn.label}</span>
        </a>
      )}

      <span className="hidden items-baseline gap-1 text-sm font-bold tracking-[-0.025em] text-[var(--text-primary)] lg:inline-flex">
        <span>Algokram</span>
      </span>

      <div className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
        {isSysDraw ? (
          <h1 className={activeClass}>SysDraw</h1>
        ) : siblingHref ? (
          <a href={siblingHref} className={linkClass}>
            SysDraw
          </a>
        ) : null}

        {!isSysDraw ? (
          <h1 className={activeClass}>JavaLab</h1>
        ) : siblingHref ? (
          <a href={siblingHref} className={linkClass}>
            JavaLab
          </a>
        ) : null}
      </div>
    </div>
  );
}
