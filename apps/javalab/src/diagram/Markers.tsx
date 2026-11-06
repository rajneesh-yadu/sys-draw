/** SVG <marker> definitions for UML line ends (normal and highlighted), shared by all lines. */
import { MARKER_SHAPES, markerId, type MarkerShape } from './notation';

const SHAPE: Record<
  MarkerShape,
  { d: string; w: number; h: number; refX: number; filled: boolean }
> = {
  // Tip at the box border (refX at the tip). "auto-start-reverse" flips start markers, so the
  // diamond's far end (x = 16) touches the whole's border and the shape lies along the line.
  triangle: { d: 'M0,0 L12,6 L0,12 z', w: 12, h: 12, refX: 12, filled: false },
  arrow: { d: 'M0,0 L10,5 L0,10', w: 10, h: 10, refX: 10, filled: false },
  diamond: { d: 'M0,4 L8,0 L16,4 L8,8 z', w: 16, h: 8, refX: 16, filled: false },
  'diamond-filled': { d: 'M0,4 L8,0 L16,4 L8,8 z', w: 16, h: 8, refX: 16, filled: true },
};

export function Markers({ prefix }: { prefix: string }) {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        {[false, true].flatMap((hl) =>
          MARKER_SHAPES.map((shape) => {
            const s = SHAPE[shape];
            const stroke = hl ? 'stroke-indigo-500' : 'stroke-slate-500';
            const fill = s.filled
              ? hl
                ? 'fill-indigo-500'
                : 'fill-slate-600 dark:fill-slate-400'
              : shape === 'arrow'
                ? 'fill-none'
                : 'fill-white dark:fill-slate-950';
            return (
              <marker
                key={markerId(prefix, shape, hl)}
                id={markerId(prefix, shape, hl)}
                viewBox={`-1 -1 ${s.w + 2} ${s.h + 2}`}
                markerWidth={s.w + 2}
                markerHeight={s.h + 2}
                refX={s.refX}
                refY={s.h / 2}
                markerUnits="userSpaceOnUse"
                orient="auto-start-reverse"
              >
                <path
                  d={s.d}
                  className={`${stroke} ${fill}`}
                  strokeWidth={1.2}
                  strokeLinejoin="round"
                />
              </marker>
            );
          }),
        )}
      </defs>
    </svg>
  );
}
