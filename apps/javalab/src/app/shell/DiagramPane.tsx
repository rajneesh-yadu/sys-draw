/**
 * Right half of the centre: the UML class diagram (diagram module, J06) of the shared CodeModel.
 * Box moves and collapses save into the board's layout; clicks select code in the editor; the
 * editor's caret highlights the type and member it is in.
 */
import { ClassDiagram } from '@/diagram';
import type { DiagramLayout } from '@/core';
import {
  activeBoard,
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
      />
    </section>
  );
}
