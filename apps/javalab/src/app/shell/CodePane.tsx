/**
 * Left half of the centre: the editor module wired to the workspace store. Every change becomes
 * an undoable board command. Diagnostics come from the shared CodeModel (model module, J05);
 * diagram clicks select code here and the caret position goes back to the diagram (J06).
 * Compiler messages from the last run (J10) join them while their file is unchanged.
 */
import { useMemo } from 'react';
import { CodeEditor, type EditorStep } from '@/editor';
import { usePlayer } from '@/views';
import {
  activeBoard,
  canRedo,
  canUndo,
  compileDiagnosticsFor,
  mergeDiagnostics,
  useBoardModel,
  useBoardRun,
  useBoardPlayer,
  useCodeLinks,
  useWorkspace,
  useWorkspaceStore,
} from '../workspace';

export function CodePane({
  onError,
  theme,
  currentStep = null,
}: {
  onError: (message: string) => void;
  theme: 'light' | 'dark';
  /** Overrides the board's trace player position (tests). */
  currentStep?: EditorStep | null;
}) {
  const board = useWorkspace(activeBoard);
  const s = useWorkspaceStore().getState(); // actions only: they never change
  const undoable = useWorkspace((st) => canUndo(st));
  const redoable = useWorkspace((st) => canRedo(st));
  const { diagnostics: parsed } = useBoardModel();
  const id = board.id;
  const run = useBoardRun(id);
  const diagnostics = useMemo(
    () => mergeDiagnostics(parsed, compileDiagnosticsFor(run, board.files)),
    [parsed, run, board.files],
  );
  const playing = usePlayer(useBoardPlayer(id));
  const stepFile = playing?.exec.step.file;
  const stepLine = playing?.exec.step.line;
  const fromPlayer = useMemo<EditorStep | null>(
    () =>
      stepFile !== undefined && stepLine !== undefined ? { file: stepFile, line: stepLine } : null,
    [stepFile, stepLine],
  );
  const step = currentStep ?? fromPlayer;
  const reveal = useCodeLinks((l) => (l.reveal?.boardId === id ? l.reveal : null));
  const setCursor = useCodeLinks((l) => l.setCursor);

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
        currentStep={step}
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
        reveal={reveal}
        onCursor={(path, line) => setCursor(id, path, line)}
      />
    </section>
  );
}
