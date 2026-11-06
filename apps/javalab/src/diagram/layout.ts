/**
 * Auto-layout with elkjs (layered, top-down: supertypes above subtypes, wholes above parts).
 * Only types without a saved position are laid out; they are placed as one block below what the
 * user already arranged, so a new class never moves existing boxes. elkjs (~1.5 MB) is loaded
 * on first use.
 */
import type { DiagramLayout } from '@/core';
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api';
import { boxSize, type UmlBox, type UmlLine } from './uml';

export type Positions = Record<string, { x: number; y: number }>;

/** Gap between the boxes already placed and a block of new ones. */
export const NEW_BLOCK_GAP = 80;

const ROOT_OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.spacing.nodeNode': '50',
  'elk.layered.spacing.nodeNodeBetweenLayers': '70',
  'elk.spacing.componentComponent': '70',
  'elk.padding': '[top=30,left=20,bottom=20,right=20]',
};

type Elk = { layout(graph: ElkNode): Promise<ElkNode> };
let elkPromise: Promise<Elk> | undefined;
function loadElk(): Promise<Elk> {
  elkPromise ??= import('elkjs/lib/elk.bundled.js').then((m) => new m.default());
  return elkPromise;
}

export function unplaced(boxes: readonly UmlBox[], layout: DiagramLayout): UmlBox[] {
  return boxes.filter((b) => layout[b.fqn] === undefined);
}

/** Bounding box of placed boxes, using estimated sizes. */
export function placedBounds(
  boxes: readonly UmlBox[],
  layout: DiagramLayout,
): { minX: number; minY: number; maxX: number; maxY: number } | undefined {
  let b: { minX: number; minY: number; maxX: number; maxY: number } | undefined;
  for (const box of boxes) {
    const p = layout[box.fqn];
    if (!p) continue;
    const s = boxSize(box, p.collapsed ?? false);
    b = {
      minX: Math.min(b?.minX ?? p.x, p.x),
      minY: Math.min(b?.minY ?? p.y, p.y),
      maxX: Math.max(b?.maxX ?? p.x + s.width, p.x + s.width),
      maxY: Math.max(b?.maxY ?? p.y + s.height, p.y + s.height),
    };
  }
  return b;
}

/**
 * Lay out `targets` (with the lines between them) with elk. Positions are absolute and start at
 * (0, 0); packages become compound nodes so their types stay together.
 */
export async function elkPositions(
  targets: readonly UmlBox[],
  lines: readonly UmlLine[],
  layout: DiagramLayout = {},
): Promise<Positions> {
  if (targets.length === 0) return {};
  const ids = new Set(targets.map((b) => b.fqn));
  const leaf = (b: UmlBox): ElkNode => ({
    id: b.fqn,
    ...boxSize(b, layout[b.fqn]?.collapsed ?? false),
  });
  const packages = [...new Set(targets.map((b) => b.pkg))];
  const children: ElkNode[] =
    packages.length > 1
      ? packages.map((pkg) => ({
          id: `pkg:${pkg}`,
          layoutOptions: { 'elk.padding': '[top=30,left=16,bottom=16,right=16]' },
          children: targets.filter((b) => b.pkg === pkg).map(leaf),
        }))
      : targets.map(leaf);
  const edges: ElkExtendedEdge[] = lines
    .filter((l) => ids.has(l.from) && ids.has(l.to) && l.from !== l.to)
    .map((l) => {
      // Supertypes go on top: lay out the "is-a" lines from parent to child.
      const up = l.kind === 'inheritance' || l.kind === 'realization';
      return { id: l.id, sources: [up ? l.to : l.from], targets: [up ? l.from : l.to] };
    });
  const elk = await loadElk();
  const result = await elk.layout({ id: 'root', layoutOptions: ROOT_OPTIONS, children, edges });

  const out: Positions = {};
  const walk = (n: ElkNode, ox: number, oy: number) => {
    const x = ox + (n.x ?? 0);
    const y = oy + (n.y ?? 0);
    if (ids.has(n.id)) out[n.id] = { x: Math.round(x), y: Math.round(y) };
    for (const c of n.children ?? []) walk(c, x, y);
  };
  for (const c of result.children ?? []) walk(c, 0, 0);

  // Normalise to start at (0, 0).
  const xs = Object.values(out).map((p) => p.x);
  const ys = Object.values(out).map((p) => p.y);
  const dx = Math.min(...xs);
  const dy = Math.min(...ys);
  for (const p of Object.values(out)) {
    p.x -= dx;
    p.y -= dy;
  }
  return out;
}

/**
 * Positions for the types that have none yet: laid out together with elk and placed below the
 * boxes the user already arranged (or at the origin on an empty diagram).
 */
export async function layoutNewTypes(
  boxes: readonly UmlBox[],
  lines: readonly UmlLine[],
  layout: DiagramLayout,
): Promise<Positions> {
  const fresh = unplaced(boxes, layout);
  if (fresh.length === 0) return {};
  const positions = await elkPositions(fresh, lines, layout);
  const bounds = placedBounds(boxes, layout);
  if (!bounds) return positions;
  for (const p of Object.values(positions)) {
    p.x += bounds.minX;
    p.y += bounds.maxY + NEW_BLOCK_GAP;
  }
  return positions;
}

/** "Auto layout" button: every box laid out again (collapsed flags kept). */
export function layoutAll(
  boxes: readonly UmlBox[],
  lines: readonly UmlLine[],
  layout: DiagramLayout,
): Promise<Positions> {
  return elkPositions(boxes, lines, layout);
}
