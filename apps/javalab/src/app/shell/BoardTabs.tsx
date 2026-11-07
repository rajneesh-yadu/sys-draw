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
    <div className="flex items-center gap-1 border-b border-slate-200 px-2 py-1 dark:border-slate-800">
      <div
        role="tablist"
        aria-label="Boards"
        data-testid="board-tabs"
        className="flex gap-1 overflow-x-auto"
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
            className={`flex min-h-6 cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-xs ${
              b.id === activeBoardId
                ? 'bg-slate-200 font-medium dark:bg-slate-800'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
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
                className="flex min-h-6 min-w-6 items-center justify-center rounded text-slate-500 hover:text-red-600 dark:text-slate-400"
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
        className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        onClick={() => report(createBoard(projectId))}
      >
        <Plus size={12} />
      </button>
    </div>
  );
}
