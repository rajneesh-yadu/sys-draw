/**
 * The UML class diagram of a CodeModel (React Flow). Fully controlled: the model and the saved
 * layout come in as props; moving or collapsing a box and auto-placing new types go out through
 * `onLayoutChange`, clicks on boxes, members and lines through `onReveal` (the app selects that
 * code). The code cursor comes in as `cursor` and highlights the type/member it is in.
 *
 * With `onEdit` (J07) the diagram also edits code: add a type, add/edit/delete members, and draw
 * relationships (drag from a box's right handle, or use its + button). Each becomes one
 * `DiagramEdit`; the app turns it into code and the new model flows back in as `model`.
 */
import {
  Background,
  Controls,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type Connection,
  type NodeChange,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { uiClasses } from '@repo/platform/ui';
import type { CodeModel, DiagramLayout, Range } from '@/core';
import type { DiagramEdit } from '@/model';
import { EditDialog, type DialogState } from './EditDialogs';
import type { EditOutcome } from './edit-forms';
import { layoutAll, layoutNewTypes, unplaced } from './layout';
import { packageFrames } from './frames';
import { Markers } from './Markers';
import { TONE_CLASSES, type DiagramBadges, type DiagramOverlay } from './overlay';
import { parallelOffsets } from './notation';
import { UmlEdge, type UmlFlowEdge } from './UmlEdge';
import { PackageNode, UmlNode, type PackageFlowNode, type UmlFlowNode } from './UmlNode';
import {
  boxSize,
  buildView,
  DEFAULT_FILTER,
  findAtCursor,
  lineTarget,
  type CodeTarget,
  type DiagramFilter,
} from './uml';

export interface DiagramCursor {
  file: string;
  /** 1-based. */
  line: number;
}

export interface ClassDiagramProps {
  model: CodeModel;
  /** Saved box positions keyed by type FQN (the only saved diagram data). */
  layout: DiagramLayout;
  /** Entries to merge into the saved layout (whole entries: x, y and collapsed). */
  onLayoutChange(patch: DiagramLayout): void;
  /** Select this code (a box, member or line was clicked). */
  onReveal(target: CodeTarget): void;
  /** Where the code cursor is; highlights the type and member around it. */
  cursor?: DiagramCursor | null | undefined;
  theme: 'light' | 'dark';
  /** Turn a diagram edit into code (J07). Without it the diagram is read-only. */
  onEdit?: ((edit: DiagramEdit) => EditOutcome) | undefined;
  onUndo?: (() => void) | undefined;
  onRedo?: (() => void) | undefined;
  canUndo?: boolean | undefined;
  canRedo?: boolean | undefined;
  /** Pattern roles to colour (J14); boxes without a role are dimmed. */
  overlay?: DiagramOverlay | null | undefined;
  /** Finding counts per type (J14). */
  badges?: DiagramBadges | undefined;
}

const nodeTypes: NodeTypes = { uml: UmlNode, package: PackageNode };
const edgeTypes: EdgeTypes = { uml: UmlEdge };

export function ClassDiagram(props: ClassDiagramProps) {
  return (
    <ReactFlowProvider>
      <Diagram {...props} />
    </ReactFlowProvider>
  );
}

function Diagram({
  model,
  layout,
  onLayoutChange,
  onReveal,
  cursor,
  theme,
  onEdit,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  overlay,
  badges,
}: ClassDiagramProps) {
  const prefix = `uml${useId().replace(/[^\w-]/g, '')}`;
  const [filter, setFilter] = useState<DiagramFilter>(DEFAULT_FILTER);
  const editable = onEdit !== undefined;
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const openAdd = useCallback(
    (fqn: string) => setDialog({ kind: 'add-member', fqn, tab: 'field' }),
    [],
  );
  const openEditMember = useCallback(
    (fqn: string, memberId: string) => setDialog({ kind: 'edit-member', fqn, memberId }),
    [],
  );
  const all = useMemo(() => buildView(model), [model]);
  const view = useMemo(() => buildView(model, filter), [model, filter]);
  const highlight = useMemo(
    () => (cursor ? findAtCursor(model, cursor.file, cursor.line) : undefined),
    [model, cursor],
  );
  const { fitView } = useReactFlow();

  // Latest props for stable callbacks (node data keeps the same functions across renders).
  const latest = useRef({ onLayoutChange, onReveal, layout });
  useLayoutEffect(() => {
    latest.current = { onLayoutChange, onReveal, layout };
  });
  const reveal = useCallback(
    (file: string, range: Range) => latest.current.onReveal({ file, range }),
    [],
  );
  const toggleCollapsed = useCallback((fqn: string) => {
    const p = latest.current.layout[fqn];
    if (p) latest.current.onLayoutChange({ [fqn]: { ...p, collapsed: !(p.collapsed ?? false) } });
  }, []);

  const derived = useMemo<UmlFlowNode[]>(
    () =>
      view.boxes.flatMap((box) => {
        const p = layout[box.fqn];
        if (!p) return []; // waits for auto-layout
        const collapsed = p.collapsed ?? false;
        const { width, height } = boxSize(box, collapsed);
        const node: UmlFlowNode = {
          id: box.fqn,
          type: 'uml',
          position: { x: p.x, y: p.y },
          initialWidth: width,
          initialHeight: height,
          // Declared up front so lines draw before the DOM is measured.
          handles: [
            {
              id: null,
              type: 'target',
              position: Position.Top,
              x: width / 2,
              y: 0,
              width: 1,
              height: 1,
            },
            {
              id: null,
              type: 'source',
              position: Position.Bottom,
              x: width / 2,
              y: height,
              width: 1,
              height: 1,
            },
          ],
          data: {
            box,
            collapsed,
            highlight: highlight?.fqn === box.fqn ? (highlight.memberId ?? 'type') : undefined,
            onReveal: reveal,
            onToggleCollapsed: toggleCollapsed,
            editable,
            connecting,
            onAdd: openAdd,
            onEditMember: openEditMember,
            role: overlay ? (overlay.roles[box.fqn] ?? null) : undefined,
            badge: badges?.[box.fqn],
          },
        };
        return [node];
      }),
    [
      overlay,
      badges,
      view,
      layout,
      highlight,
      reveal,
      toggleCollapsed,
      editable,
      connecting,
      openAdd,
      openEditMember,
    ],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<UmlFlowNode>(derived);
  useEffect(() => {
    setNodes((prev) => {
      const old = new Map(prev.map((n) => [n.id, n]));
      return derived.map((n) => {
        const o = old.get(n.id);
        if (!o) return n;
        return {
          ...n,
          ...(o.measured ? { measured: o.measured } : {}),
          ...(o.selected ? { selected: true } : {}),
          ...(o.dragging ? { dragging: true, position: o.position } : {}),
        };
      });
    });
  }, [derived, setNodes]);

  const frames = useMemo(() => packageFrames(nodes), [nodes]);
  const shown = useMemo(() => [...frames, ...nodes], [frames, nodes]);
  const handleNodesChange = useCallback(
    (changes: NodeChange<UmlFlowNode | PackageFlowNode>[]) =>
      onNodesChange(
        changes.filter(
          (c): c is NodeChange<UmlFlowNode> => !('id' in c && c.id.startsWith('pkg:')),
        ),
      ),
    [onNodesChange],
  );

  const edges = useMemo<UmlFlowEdge[]>(() => {
    const placed = new Set(derived.map((n) => n.id));
    const lines = view.lines.filter((l) => placed.has(l.from) && placed.has(l.to));
    const offsets = parallelOffsets(lines);
    return lines.map((line) => ({
      id: line.id,
      source: line.from,
      target: line.to,
      type: 'uml',
      data: {
        line,
        markers: prefix,
        offset: offsets[line.id] ?? 0,
        active:
          highlight !== undefined && (line.from === highlight.fqn || line.to === highlight.fqn),
      },
    }));
  }, [derived, view, highlight, prefix]);

  // Auto-layout types that have no saved position yet (new classes, or a fresh board).
  const pending = useRef('');
  const mounted = useRef(true);
  useEffect(() => {
    // set again on (re)mount: StrictMode runs effects mount → cleanup → mount in dev
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const fresh = unplaced(all.boxes, layout);
    const key = fresh.map((b) => b.fqn).join('\n');
    if (fresh.length === 0 || pending.current === key) return;
    pending.current = key;
    const wasEmpty = fresh.length === all.boxes.length;
    layoutNewTypes(all.boxes, all.lines, layout).then(
      (positions) => {
        pending.current = '';
        if (!mounted.current) return;
        const patch: DiagramLayout = {};
        for (const [fqn, p] of Object.entries(positions)) {
          if (!latest.current.layout[fqn]) patch[fqn] = p;
        }
        if (Object.keys(patch).length > 0) latest.current.onLayoutChange(patch);
        if (wasEmpty) requestAnimationFrame(() => void fitView({ padding: 0.15 }));
      },
      (e: unknown) => {
        pending.current = '';
        console.error('[javalab] Diagram auto-layout failed:', e);
      },
    );
  }, [all, layout, fitView]);

  const relayout = () => {
    void layoutAll(all.boxes, all.lines, layout).then((positions) => {
      if (!mounted.current) return;
      const patch: DiagramLayout = {};
      for (const [fqn, p] of Object.entries(positions)) {
        const collapsed = latest.current.layout[fqn]?.collapsed;
        patch[fqn] = collapsed === undefined ? p : { ...p, collapsed };
      }
      latest.current.onLayoutChange(patch);
      requestAnimationFrame(() => void fitView({ padding: 0.15 }));
    });
  };

  const setAllCollapsed = (collapsed: boolean) => {
    const patch: DiagramLayout = {};
    for (const b of view.boxes) {
      const p = layout[b.fqn];
      if (p && (p.collapsed ?? false) !== collapsed) patch[b.fqn] = { ...p, collapsed };
    }
    if (Object.keys(patch).length > 0) onLayoutChange(patch);
  };

  return (
    <div data-testid="class-diagram" className="relative h-full w-full">
      <Markers prefix={prefix} />
      <ReactFlow<UmlFlowNode | PackageFlowNode, UmlFlowEdge>
        nodes={shown}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStop={(_e, _node, dragged) => {
          const patch: DiagramLayout = {};
          for (const n of dragged) {
            if (n.type !== 'uml') continue;
            const collapsed = latest.current.layout[n.id]?.collapsed;
            const x = Math.round(n.position.x);
            const y = Math.round(n.position.y);
            patch[n.id] = collapsed === undefined ? { x, y } : { x, y, collapsed };
          }
          if (Object.keys(patch).length > 0) onLayoutChange(patch);
        }}
        onEdgeClick={(_e, edge) => {
          const target = edge.data ? lineTarget(model, edge.data.line) : undefined;
          if (target) onReveal(target);
        }}
        nodesConnectable={editable}
        onConnectStart={() => setConnecting(true)}
        onConnectEnd={() => setConnecting(false)}
        onConnect={(c: Connection) => {
          setConnecting(false);
          if (c.source && c.target) {
            setDialog({ kind: 'add-member', fqn: c.source, tab: 'relation', to: c.target });
          }
        }}
        deleteKeyCode={null}
        colorMode={theme}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        maxZoom={2}
      >
        <Background gap={20} size={1.25} color="var(--canvas-dot)" />
        <Controls showInteractive={false} />
        <Panel position="top-left">
          <div
            role="toolbar"
            aria-label="Diagram"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/95 px-2 py-1 text-xs shadow-[var(--shadow-sm)] backdrop-blur-md"
          >
            {editable && (
              <>
                <button
                  type="button"
                  className={uiClasses.primary}
                  onClick={() =>
                    setDialog({ kind: 'add-type', pkg: filter.pkg ?? commonPackage(model) })
                  }
                  title="Add a class, interface, enum or record (a new file)"
                >
                  + Type
                </button>
                {onUndo && (
                  <button
                    type="button"
                    className={uiClasses.toolbarButton}
                    onClick={onUndo}
                    disabled={!canUndo}
                    title="Undo the last code change"
                  >
                    Undo
                  </button>
                )}
                {onRedo && (
                  <button
                    type="button"
                    className={uiClasses.toolbarButton}
                    onClick={onRedo}
                    disabled={!canRedo}
                    title="Redo"
                  >
                    Redo
                  </button>
                )}
                <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" aria-hidden />
              </>
            )}
            <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
              <span>Package</span>
              <select
                aria-label="Show package"
                className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                value={filter.pkg === undefined ? '*' : `p:${filter.pkg}`}
                onChange={(e) => {
                  const v = e.target.value;
                  setFilter({ ...filter, pkg: v === '*' ? undefined : v.slice(2) });
                }}
              >
                <option value="*">All packages</option>
                {all.packages.map((p) => (
                  <option key={p} value={`p:${p}`}>
                    {p === '' ? '(default package)' : p}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={!filter.hideDependencies}
                onChange={(e) => setFilter({ ...filter, hideDependencies: !e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--accent)] cursor-pointer"
              />
              Dependencies
            </label>
            <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" aria-hidden />
            <button
              type="button"
              className={uiClasses.toolbarButton}
              onClick={() => setAllCollapsed(true)}
            >
              Collapse all
            </button>
            <button
              type="button"
              className={uiClasses.toolbarButton}
              onClick={() => setAllCollapsed(false)}
            >
              Expand all
            </button>
            <button
              type="button"
              className={uiClasses.toolbarButton}
              onClick={relayout}
              title="Lay out every box again"
            >
              Auto layout
            </button>
          </div>
        </Panel>
        {overlay && (
          // bottom-right: the toolbar wraps in a narrow pane and would sit under a top-right legend
          <Panel position="bottom-right" className="!mb-6">
            <div
              data-testid="pattern-legend"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/95 px-2.5 py-2 text-xs shadow-[var(--shadow-sm)] backdrop-blur-md"
            >
              <p className="font-medium">{overlay.title}</p>
              <ul className="mt-0.5 flex flex-col gap-0.5">
                {overlay.legend.map((l) => (
                  <li key={l.role} className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className={`h-2.5 w-2.5 rounded-sm ${TONE_CLASSES[l.tone].swatch}`}
                    />
                    {l.role}
                  </li>
                ))}
              </ul>
              <p className="mt-0.5 text-[10px] text-slate-500">Detected by a heuristic</p>
            </div>
          </Panel>
        )}
      </ReactFlow>
      {model.types.length === 0 && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-slate-500">
          No types yet. Add a class, interface, enum or record in the code
          {editable ? ' (or with + Type)' : ''} and it appears here.
        </p>
      )}
      {dialog && onEdit && (
        <EditDialog
          key={JSON.stringify(dialog)}
          state={dialog}
          model={model}
          onEdit={onEdit}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

/** The package most types are in (where a new type most likely goes). */
function commonPackage(model: CodeModel): string {
  const count = new Map<string, number>();
  for (const t of model.types) count.set(t.pkg, (count.get(t.pkg) ?? 0) + 1);
  let best = '';
  let n = 0;
  for (const [pkg, c] of count) {
    if (c > n) {
      best = pkg;
      n = c;
    }
  }
  return best;
}
