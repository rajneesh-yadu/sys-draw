/**
 * Left half of the centre: the board's Java files. J01 edits them in a plain text area so a code
 * board can be changed and saved; the Monaco editor (editor module, J04) replaces this pane.
 */
import { useState } from 'react';
import { activeBoard, useWorkspace } from '../workspace';

export function CodePane({ onError }: { onError: (message: string) => void }) {
  const board = useWorkspace(activeBoard);
  const setFileContent = useWorkspace((s) => s.setFileContent);
  const [selected, setSelected] = useState<{ boardId: string; path: string } | null>(null);
  const path =
    selected?.boardId === board.id && board.files.some((f) => f.path === selected.path)
      ? selected.path
      : board.files[0]?.path;
  const file = board.files.find((f) => f.path === path);

  return (
    <section
      aria-label="Code"
      data-testid="code-pane"
      className="flex min-h-0 min-w-0 flex-col border-r border-slate-200 dark:border-slate-800"
    >
      <div role="tablist" aria-label="Files" className="flex gap-1 overflow-x-auto px-2 py-1">
        {board.files.map((f) => (
          <button
            key={f.path}
            type="button"
            role="tab"
            aria-selected={f.path === path}
            onClick={() => setSelected({ boardId: board.id, path: f.path })}
            className={`rounded px-2 py-0.5 font-mono text-[11px] ${
              f.path === path
                ? 'bg-slate-200 dark:bg-slate-800'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'
            }`}
          >
            {f.path}
          </button>
        ))}
      </div>
      {file ? (
        <textarea
          aria-label={`Source of ${file.path}`}
          spellCheck={false}
          className="min-h-0 flex-1 resize-none bg-slate-50 p-3 font-mono text-xs leading-5 outline-none dark:bg-slate-900"
          value={file.content}
          onChange={(e) => {
            const r = setFileContent(board.id, file.path, e.target.value);
            if (!r.ok) onError(r.reason);
          }}
        />
      ) : (
        <p className="p-3 text-xs text-slate-500">This board has no files.</p>
      )}
      <p className="border-t border-slate-200 px-2 py-0.5 text-[10px] text-slate-400 dark:border-slate-800">
        Plain editor — Monaco with highlighting and errors arrives in J04.
      </p>
    </section>
  );
}
