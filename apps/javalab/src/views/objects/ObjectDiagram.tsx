/** UML object diagram of the current step (SVG). Collectable objects are greyed. */
import { useMemo } from 'react';
import type { ExecState } from '@/trace';
import { OBJ, objectDiagram, objectTitle, type ObjectBoxView } from './model';

const M = 16;

function edgePoint(b: ObjectBoxView, tx: number, ty: number) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const s = Math.min(Math.abs(b.w / 2 / (dx || 1e-9)), Math.abs(b.h / 2 / (dy || 1e-9)));
  return { x: cx + dx * s, y: cy + dy * s };
}

export function ObjectDiagram({ exec }: { exec: ExecState }) {
  const d = useMemo(() => objectDiagram(exec), [exec]);
  const byId = new Map(d.boxes.map((b) => [b.id, b]));
  if (d.boxes.length === 0) {
    return (
      <p data-testid="object-diagram-empty" className="p-4 text-xs text-slate-500">
        No program objects at this step.
      </p>
    );
  }
  return (
    <svg
      data-testid="object-diagram"
      role="img"
      aria-label={`Object diagram at step ${exec.index}`}
      width={d.width + M * 2}
      height={d.height + M * 2}
      className="font-mono text-[11px]"
    >
      <defs>
        <marker
          id="obj-link"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0,0 L8,4 L0,8" fill="none" className="stroke-slate-500" />
        </marker>
      </defs>
      <g transform={`translate(${M},${M})`}>
        {d.links.map((l) => {
          const a = byId.get(l.from)!;
          const b = byId.get(l.to)!;
          const self = a === b;
          const p = edgePoint(a, b.x + b.w / 2, b.y + b.h / 2);
          const q = edgePoint(b, a.x + a.w / 2, a.y + a.h / 2);
          const path = self
            ? `M${a.x + a.w},${a.y + 10} c30,0 30,24 0,24`
            : `M${p.x},${p.y} L${q.x},${q.y}`;
          return (
            <g
              key={`${l.from}.${l.label}`}
              data-testid={`object-link-${l.from}-${l.label}`}
              data-to={l.to}
            >
              <path d={path} fill="none" markerEnd="url(#obj-link)" className="stroke-slate-500" />
              <text
                x={self ? a.x + a.w + 32 : (p.x + q.x) / 2 + 4}
                y={self ? a.y + 26 : (p.y + q.y) / 2 - 4}
                className="fill-slate-500"
              >
                {l.label}
              </text>
            </g>
          );
        })}
        {d.boxes.map((b) => (
          <g
            key={b.id}
            data-testid={`object-box-${b.id}`}
            data-collectable={b.collectable}
            opacity={b.collectable ? 0.4 : 1}
          >
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={3}
              strokeDasharray={b.collectable ? '4 3' : undefined}
              className="fill-white stroke-slate-400 dark:fill-slate-900"
            />
            <text
              x={b.x + b.w / 2}
              y={b.y + 16}
              textAnchor="middle"
              textDecoration="underline"
              className="fill-slate-800 font-semibold dark:fill-slate-100"
            >
              {objectTitle(b)}
            </text>
            <line
              x1={b.x}
              x2={b.x + b.w}
              y1={b.y + OBJ.header}
              y2={b.y + OBJ.header}
              className="stroke-slate-300 dark:stroke-slate-700"
            />
            {b.attrs.map((a, i) => (
              <text
                key={a.name}
                x={b.x + 8}
                y={b.y + OBJ.header + OBJ.pad + 12 + i * OBJ.row}
                className="fill-slate-700 dark:fill-slate-200"
              >
                {a.name} = {a.text}
              </text>
            ))}
            {b.collectable && (
              <text
                x={b.x + b.w - 6}
                y={b.y + b.h - 6}
                textAnchor="end"
                className="fill-slate-400 text-[9px]"
              >
                collectable
              </text>
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
