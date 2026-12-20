/** Tabs for the active project's code boards: switch, rename (double-click), add, delete. */
import { Plus, X } from 'lucide-react';
import { workspaceKit } from '@/core';
import { activeBoard, useWorkspace } from '../workspace';
import { InlineName } from './InlineName';

export function BoardTabs({ onError }: { onError: (message: string) => void }) {
  const projectId = useWorkspace((s) => activeBoard(s).projectId);
  const data = useWorkspace((s) => s.data);
  const boards = workspaceKit.boardsOfProject(data, projectId);
  const activeBoardId = useWorkspace((s) => s.activeBoardId);
  const selectBoard = useWorkspace((s) => s.selectBoard);
  const createBoard = useWorkspace((s) => s.createBoard);
  const renameBoard = useWorkspace((s) => s.renameBoard);
  const deleteBoard = useWorkspace((s) => s.deleteBoard);
  const report = (r: { ok: true } | { ok: false; reason: string }) => {
    if (!r.ok) onError(r.reason);
  };

  return (
    <div className="flex h-9 shrink-0 items-end gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2">
      <div
        role="tablist"
        aria-label="Boards"
        data-testid="board-tabs"
        className="flex min-w-0 items-end gap-0.5 overflow-x-auto"
      >
        {boards.map((b) => (
          <div
            key={b.id}
            role="tab"
            tabIndex={0}
            aria-selected={b.id === activeBoardId}
            onClick={() => selectBoard(b.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.target === e.currentTarget) selectBoard(b.id);
            }}
            className={`flex min-h-7 cursor-pointer items-center gap-1 rounded-t-md border border-b-0 px-2.5 py-1 text-xs transition-colors duration-150 ${
              b.id === activeBoardId
                ? 'border-[var(--border-hairline)] border-t-2 border-t-[var(--accent)] bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <InlineName
              value={b.name}
              label="Board name"
              onRename={(n) => renameBoard(b.id, n)}
              onError={onError}
            />
            {boards.length > 1 && (
              <button
                type="button"
                aria-label={`Delete ${b.name}`}
                className="flex min-h-5 min-w-5 items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  report(deleteBoard(b.id));
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        aria-label="New code board"
        className="mb-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-[background-color,color] duration-150 cursor-pointer"
        onClick={() => report(createBoard(projectId))}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}
