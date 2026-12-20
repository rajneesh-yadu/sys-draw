/**
 * Right half of the centre: the UML class diagram (diagram module, J06) of the shared CodeModel.
 * Box moves and collapses save into the board's layout; clicks select code in the editor; the
 * editor's caret highlights the type and member it is in. Diagram edits (J07) become code
 * through the store's `editFromDiagram`, one undo step each. Design-review findings show as
 * badges on boxes and a detected pattern can be coloured by role (J14).
 */
import { useMemo, useState } from 'react';
import { badgesFrom, ClassDiagram, overlayFrom } from '@/diagram';
import { PATTERN_ROLES } from '@/rules';
import { ObjectDiagram, usePlayer } from '@/views';
import type { TracePlayer } from '@/trace';
import type { DiagramLayout } from '@/core';
import {
  activeBoard,
  canRedo,
  canUndo,
  useBoardModel,
  useBoardPlayer,
  useBoardReview,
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
  const review = useBoardReview();
  const overlayKey = useCodeLinks((l) => (l.overlay?.boardId === boardId ? l.overlay.key : null));
  const setOverlay = useCodeLinks((l) => l.setOverlay);
  const badges = useMemo(() => badgesFrom(review.findings), [review.findings]);
  const shown = review.patterns.find((p) => p.key === overlayKey);
  const overlay = useMemo(
    () =>
      shown
        ? overlayFrom(
            `${shown.name} · ${shown.confidence} confidence`,
            PATTERN_ROLES[shown.pattern],
            shown.roles,
          )
        : null,
    [shown],
  );

  return (
    <section
      aria-label="Class diagram"
      data-testid="diagram-pane"
      className="flex min-h-0 min-w-0 flex-col bg-[var(--bg-page)]"
    >
      <div
        role="tablist"
        aria-label="Diagram"
        className="flex items-center gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
      >
        <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
          {(['class', 'objects'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded px-2 py-0.5 text-xs transition-[background-color,color] duration-150 cursor-pointer ${
                view === v
                  ? 'bg-[var(--accent-tint)] font-semibold text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {v === 'class' ? 'Classes' : 'Objects'}
            </button>
          ))}
        </div>
        {view === 'class' && review.patterns.length > 0 && (
          <label className="ml-auto flex items-center gap-1.5 text-[var(--text-muted)]">
            Patterns
            <select
              aria-label="Pattern overlay"
              className="max-w-56 rounded-md border border-[var(--border-strong)] bg-[var(--bg-page)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]"
              value={shown?.key ?? ''}
              onChange={(e) => setOverlay(boardId, e.target.value || null)}
            >
              <option value="">Off</option>
              {review.patterns.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name} ·{' '}
                  {p.key
                    .slice(p.key.indexOf(':') + 1)
                    .split(/[.$]/)
                    .pop()}{' '}
                  ({p.confidence})
                </option>
              ))}
            </select>
          </label>
        )}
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
          overlay={overlay}
          badges={badges}
        />
      )}
    </section>
  );
}

function Objects({ player }: { player: TracePlayer }) {
  const snap = usePlayer(player)!;
  return <ObjectDiagram exec={snap.exec} />;
}
