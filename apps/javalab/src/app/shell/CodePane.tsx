/**
 * Left half of the centre: the editor module wired to the workspace store. Every change becomes
 * an undoable board command. Diagnostics come from the J04 stub until J05's parser replaces it.
 */
import { useMemo } from 'react';
import { CodeEditor, stubDiagnostics, type EditorStep } from '@/editor';
import { activeBoard, canRedo, canUndo, useWorkspace, useWorkspaceStore } from '../workspace';

export function CodePane({
  onError,
  theme,
  currentStep = null,
}: {
  onError: (message: string) => void;
  theme: 'light' | 'dark';
  /** The trace player's position (J08). */
  currentStep?: EditorStep | null;
}) {
  const board = useWorkspace(activeBoard);
  const s = useWorkspaceStore().getState(); // actions only: they never change
  const undoable = useWorkspace((st) => canUndo(st));
  const redoable = useWorkspace((st) => canRedo(st));
  const diagnostics = useMemo(() => stubDiagnostics(board.files), [board.files]);
  const id = board.id;

  return (
    <section
      aria-label="Code"
      data-testid="code-pane"
      className="flex min-h-0 min-w-0 flex-col border-r border-slate-200 dark:border-slate-800"
    >
      <CodeEditor
        boardId={id}
        files={board.files}
        diagnostics={diagnostics}
        breakpoints={board.breakpoints}
        currentStep={currentStep}
        theme={theme}
        onChange={(path, content) => s.setFileContent(id, path, content)}
        onAddFile={(path) => s.addFile(id, path)}
        onRenameFile={(from, to) => s.renameFile(id, from, to)}
        onDeleteFile={(path) => s.deleteFile(id, path)}
        onToggleBreakpoint={(path, line) => s.toggleBreakpoint(id, path, line)}
        onSave={(path) => s.formatFile(id, path)}
        onUndo={() => s.undo(id)}
        onRedo={() => s.redo(id)}
        canUndo={undoable}
        canRedo={redoable}
        onError={onError}
      />
    </section>
  );
}
