/**
 * Unified VS Code / Cursor-style topbar panel toggles (Left | Bottom | Right) shared by
 * SysDraw and JavaLab so sidebar/drawer controls are unmistakable and identical in both labs.
 */
import { PanelBottom, PanelLeft, PanelRight } from 'lucide-react';

export interface PanelLayoutTogglesProps {
  leftOpen: boolean;
  bottomOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleBottom: () => void;
  onToggleRight: () => void;
  leftTitle?: string;
  bottomTitle?: string;
  rightTitle?: string;
}

export function PanelLayoutToggles({
  leftOpen,
  bottomOpen,
  rightOpen,
  onToggleLeft,
  onToggleBottom,
  onToggleRight,
  leftTitle = 'Toggle left sidebar (Ctrl/⌘+B or [)',
  bottomTitle = 'Toggle bottom drawer (Ctrl/⌘+J)',
  rightTitle = 'Toggle right sidebar (Ctrl/⌘+. or ])',
}: PanelLayoutTogglesProps) {
  const itemClass = (active: boolean) =>
    `inline-flex h-6 w-6 items-center justify-center rounded transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer ${
      active
        ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
        : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div
      role="group"
      aria-label="Toggle workspace panels"
      className="inline-flex h-8 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1"
    >
      <button
        type="button"
        data-testid="topbar-toggle-left"
        aria-label="Toggle left sidebar"
        aria-pressed={leftOpen}
        title={leftTitle}
        onClick={onToggleLeft}
        className={itemClass(leftOpen)}
      >
        <PanelLeft size={14} aria-hidden />
      </button>
      <button
        type="button"
        data-testid="topbar-toggle-bottom"
        aria-label="Toggle bottom panel"
        aria-pressed={bottomOpen}
        title={bottomTitle}
        onClick={onToggleBottom}
        className={itemClass(bottomOpen)}
      >
        <PanelBottom size={14} aria-hidden />
      </button>
      <button
        type="button"
        data-testid="topbar-toggle-right"
        aria-label="Toggle right sidebar"
        aria-pressed={rightOpen}
        title={rightTitle}
        onClick={onToggleRight}
        className={itemClass(rightOpen)}
      >
        <PanelRight size={14} aria-hidden />
      </button>
    </div>
  );
}
