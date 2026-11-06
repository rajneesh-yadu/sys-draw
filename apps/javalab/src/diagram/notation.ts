/**
 * UML line notation and the geometry of "floating" lines (they leave a box at its border,
 * pointing at the other box's centre, instead of fixed handles). Pure, so tests can check it.
 */
import type { RelationKind } from '@/core';

export type MarkerShape = 'triangle' | 'arrow' | 'diamond' | 'diamond-filled';

/**
 * - inheritance: solid line, hollow triangle at the supertype
 * - realization: dashed line, hollow triangle at the interface
 * - composition: solid line, filled diamond at the whole
 * - aggregation: solid line, hollow diamond at the whole
 * - association: solid line, open arrow at the navigable end
 * - dependency:  dashed line, open arrow at the used type
 */
export const NOTATION: Record<
  RelationKind,
  { dashed: boolean; start?: MarkerShape; end?: MarkerShape; title: string }
> = {
  inheritance: { dashed: false, end: 'triangle', title: 'extends' },
  realization: { dashed: true, end: 'triangle', title: 'implements' },
  composition: { dashed: false, start: 'diamond-filled', title: 'composition (owns)' },
  aggregation: { dashed: false, start: 'diamond', title: 'aggregation (has)' },
  association: { dashed: false, end: 'arrow', title: 'association (knows)' },
  dependency: { dashed: true, end: 'arrow', title: 'dependency (uses)' },
};

export const MARKER_SHAPES: readonly MarkerShape[] = [
  'triangle',
  'arrow',
  'diamond',
  'diamond-filled',
];

export function markerId(prefix: string, shape: MarkerShape, active: boolean): string {
  return `${prefix}-${shape}${active ? '-hl' : ''}`;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}

export const center = (r: Rect): Point => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

/** Where the line from the rect's centre towards `toward` crosses the rect's border. */
export function borderPoint(r: Rect, toward: Point): Point {
  const c = center(r);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (dx === 0 && dy === 0) return c;
  const sx = dx === 0 ? Infinity : r.width / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : r.height / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: c.x + dx * s, y: c.y + dy * s };
}

/** Space between parallel lines joining the same two boxes. */
export const PARALLEL_GAP = 14;

/**
 * End points of a line between two boxes. `offset` shifts it sideways (parallel lines between
 * the same pair of boxes don't overlap).
 */
export function floatingEnds(a: Rect, b: Rect, offset = 0): { source: Point; target: Point } {
  const ca = center(a);
  const cb = center(b);
  const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1;
  const nx = (-(cb.y - ca.y) / len) * offset;
  const ny = ((cb.x - ca.x) / len) * offset;
  const source = borderPoint(a, cb);
  const target = borderPoint(b, ca);
  return {
    source: { x: source.x + nx, y: source.y + ny },
    target: { x: target.x + nx, y: target.y + ny },
  };
}

/** A point `t` of the way from a to b, pushed `side` px to the left of the direction a→b. */
export function along(a: Point, b: Point, t: number, side = 0): Point {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return {
    x: a.x + (b.x - a.x) * t + (-(b.y - a.y) / len) * side,
    y: a.y + (b.y - a.y) * t + ((b.x - a.x) / len) * side,
  };
}

/** Sideways offsets for lines sharing the same pair of boxes (either direction). */
export function parallelOffsets(lines: readonly { id: string; from: string; to: string }[]) {
  const groups = new Map<string, string[]>();
  for (const l of lines) {
    const key = [l.from, l.to].sort().join('|');
    groups.set(key, [...(groups.get(key) ?? []), l.id]);
  }
  const out: Record<string, number> = {};
  for (const ids of groups.values()) {
    ids.forEach((id, i) => (out[id] = (i - (ids.length - 1) / 2) * PARALLEL_GAP));
  }
  // An offset is "left of from→to"; lines drawn the other way round must flip it.
  for (const l of lines) {
    if (l.from > l.to) out[l.id] = -(out[l.id] ?? 0);
  }
  return out;
}
