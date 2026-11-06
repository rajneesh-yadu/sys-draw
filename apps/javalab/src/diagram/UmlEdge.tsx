/** A UML relationship line between two boxes, with its arrowhead/diamond and labels. */
import {
  EdgeLabelRenderer,
  useInternalNode,
  type Edge,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react';
import { memo } from 'react';
import { along, floatingEnds, markerId, NOTATION, type Rect } from './notation';
import type { UmlLine } from './uml';

export interface UmlEdgeData extends Record<string, unknown> {
  line: UmlLine;
  /** Prefix of the <marker> ids of this diagram instance. */
  markers: string;
  offset: number;
  /** Touches the box the code cursor is in. */
  active: boolean;
}
export type UmlFlowEdge = Edge<UmlEdgeData, 'uml'>;

function rectOf(n: InternalNode): Rect {
  return {
    x: n.internals.positionAbsolute.x,
    y: n.internals.positionAbsolute.y,
    width: n.measured.width ?? n.width ?? n.initialWidth ?? 0,
    height: n.measured.height ?? n.height ?? n.initialHeight ?? 0,
  };
}

const Label = ({ x, y, text, testId }: { x: number; y: number; text: string; testId: string }) => (
  <div
    data-testid={testId}
    style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
    className="nodrag nopan pointer-events-none absolute rounded bg-white/80 px-0.5 font-mono text-[10px] leading-3 text-slate-600 dark:bg-slate-950/80 dark:text-slate-300"
  >
    {text}
  </div>
);

function UmlEdgeView({ id, source, target, data, selected }: EdgeProps<UmlFlowEdge>) {
  const s = useInternalNode(source);
  const t = useInternalNode(target);
  if (!s || !t || !data) return null;
  const { line, offset, active } = data;
  const hl = active || (selected ?? false);
  const n = NOTATION[line.kind];
  const { source: a, target: b } = floatingEnds(rectOf(s), rectOf(t), offset);
  const d = `M ${a.x},${a.y} L ${b.x},${b.y}`;
  const start = n.start ? `url(#${markerId(data.markers, n.start, hl)})` : undefined;
  const end = n.end ? `url(#${markerId(data.markers, n.end, hl)})` : undefined;
  const mid = along(a, b, 0.5, -9);
  const fromM = along(a, b, 0.1, 10);
  const toM = along(a, b, 0.9, 10);
  return (
    <>
      <path
        id={id}
        d={d}
        fill="none"
        data-testid={`uml-edge-${line.kind}`}
        data-from={line.from}
        data-to={line.to}
        markerStart={start}
        markerEnd={end}
        strokeDasharray={n.dashed ? '6 4' : undefined}
        strokeWidth={hl ? 1.8 : 1.2}
        className={`react-flow__edge-path ${hl ? '!stroke-indigo-500' : '!stroke-slate-500'}`}
      >
        <title>{`${line.from} → ${line.to}: ${n.title}`}</title>
      </path>
      {/* Wider invisible path so lines are easy to click. */}
      <path
        d={d}
        fill="none"
        strokeOpacity={0}
        strokeWidth={12}
        className="react-flow__edge-interaction"
      />
      <EdgeLabelRenderer>
        {line.label && <Label x={mid.x} y={mid.y} text={line.label} testId="uml-edge-label" />}
        {line.fromMultiplicity && (
          <Label x={fromM.x} y={fromM.y} text={line.fromMultiplicity} testId="uml-mult-from" />
        )}
        {line.toMultiplicity && (
          <Label x={toM.x} y={toM.y} text={line.toMultiplicity} testId="uml-mult-to" />
        )}
      </EdgeLabelRenderer>
    </>
  );
}

export const UmlEdge = memo(UmlEdgeView);
