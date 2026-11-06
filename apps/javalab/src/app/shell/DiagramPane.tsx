/**
 * Right half of the centre: the UML class diagram (diagram module, J06) of the shared CodeModel.
 * Box moves and collapses save into the board's layout; clicks select code in the editor; the
 * editor's caret highlights the type and member it is in. Diagram edits (J07) become code
 * through the store's `editFromDiagram`, one undo step each.
 */
import { useState } from 'react';
import { ClassDiagram } from '@/diagram';
import { ObjectDiagram, usePlayer } from '@/views';
import type { TracePlayer } from '@/trace';
import type { DiagramLayout } from '@/core';
import {
  activeBoard,
  canRedo,
  canUndo,
  useBoardModel,
  useBoardPlayer,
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
  const player = useBoardPlayer(boardId);
  const [view, setView] = useState<'class' | 'objects'>('class');

  return (
    <section
      aria-label="Class diagram"
      data-testid="diagram-pane"
      className="flex min-h-0 min-w-0 flex-col"
    >
      <div
        role="tablist"
        aria-label="Diagram"
        className="flex gap-1 border-b border-slate-200 px-2 py-1 text-xs dark:border-slate-800"
      >
        {(['class', 'objects'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`rounded px-2 py-0.5 ${view === v ? 'bg-slate-200 font-medium dark:bg-slate-800' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'}`}
          >
            {v === 'class' ? 'Classes' : 'Objects'}
          </button>
        ))}
      </div>
      {view === 'objects' ? (
        <div className="min-h-0 flex-1 overflow-auto">
          {player ? (
            <Objects player={player} />
          ) : (
            <p className="p-4 text-xs text-slate-500">
              The object diagram shows live objects at the current step of a trace. Open a trace in
              the bottom drawer.
            </p>
          )}
        </div>
      ) : (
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
      )}
    </section>
  );
}

function Objects({ player }: { player: TracePlayer }) {
  const snap = usePlayer(player)!;
  return <ObjectDiagram exec={snap.exec} />;
}
