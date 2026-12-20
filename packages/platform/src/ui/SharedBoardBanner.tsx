/**
 * Banner shown above a read-only shared board (`/sysdraw/share/<slug>` or `/javalab/share/<slug>`).
 */
import { CopyPlus, Eye } from 'lucide-react';
import * as ui from './styles';

export interface SharedBoardBannerProps {
  boardName: string;
  cloning?: boolean;
  onClone: () => void;
  workspaceHref: string;
}

export function SharedBoardBanner({
  boardName,
  cloning = false,
  onClone,
  workspaceHref,
}: SharedBoardBannerProps) {
  return (
    <div
      data-testid="shared-board-banner"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 py-1.5 text-xs text-[var(--text-primary)]"
    >
      <div className="flex items-center gap-2">
        <Eye size={14} aria-hidden />
        <span>
          Viewing shared board (read-only): <strong>{boardName}</strong>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <a href={workspaceHref} className={`${ui.button} no-underline`}>
          Open my workspace
        </a>
        <button
          type="button"
          data-testid="clone-shared-board-btn"
          disabled={cloning}
          onClick={onClone}
          className={ui.primary}
        >
          <CopyPlus size={13} aria-hidden />
          {cloning ? 'Cloning…' : 'Clone to my workspace'}
        </button>
      </div>
    </div>
  );
}
