/**
 * Right half of the centre: the UML class diagram (diagram module, J06) of the shared CodeModel.
 * Box moves and collapses save into the board's layout; clicks select code in the editor; the
 * editor's caret highlights the type and member it is in. Diagram edits (J07) become code
 * through the store's `editFromDiagram`, one undo step each.
 */
import { ClassDiagram } from '@/diagram';
import type { DiagramLayout } from '@/core';
import {
  activeBoard,
  canRedo,
  canUndo,
  useBoardModel,
  useCodeLinks,
  useWorkspace,
  useWorkspaceStore,
} from '../workspace';

const NO_LAYOUT: DiagramLayout = {};

export function DiagramPane({ theme }: { theme: 'light' | 'dark' }) {
  const boardId = useWorkspace((s) => activeBoard(s).id);
  const layout = useWorkspace((s) => s.data.layouts[s.activeBoardId]) ?? NO_LAYOUT;
  const model = useBoardModel();
  const store = useWorkspaceStore();
  const cursor = useCodeLinks((l) => (l.cursor?.boardId === boardId ? l.cursor : null));
  const revealCode = useCodeLinks((l) => l.revealCode);
  const undoable = useWorkspace((s) => canUndo(s));
  const redoable = useWorkspace((s) => canRedo(s));

  return (
    <section
      aria-label="Class diagram"
      data-testid="diagram-pane"
      className="flex min-h-0 min-w-0 flex-col"
    >
      <ClassDiagram
        key={boardId}
        model={model}
        layout={layout}
        theme={theme}
        cursor={cursor}
        onLayoutChange={(patch) => {
          const r = store.getState().updateLayout(boardId, patch);
          if (!r.ok) console.error('[javalab] Layout not saved:', r.reason);
        }}
        onReveal={(t) => revealCode(boardId, t.file, t.range)}
        onEdit={(edit) => store.getState().editFromDiagram(boardId, edit)}
        onUndo={() => store.getState().undo(boardId)}
        onRedo={() => store.getState().redo(boardId)}
        canUndo={undoable}
        canRedo={redoable}
      />
    </section>
  );
}
