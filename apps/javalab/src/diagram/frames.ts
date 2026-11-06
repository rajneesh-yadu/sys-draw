/** Package frames: dashed boxes behind the types of each named package. */
import type { Node } from '@xyflow/react';
import type { PackageFlowNode, UmlFlowNode } from './UmlNode';

/** Room around a package's boxes inside its frame. */
const FRAME_PAD = 18;

function sizeOf(n: Node): { width: number; height: number } {
  return {
    width: n.measured?.width ?? n.width ?? n.initialWidth ?? 0,
    height: n.measured?.height ?? n.height ?? n.initialHeight ?? 0,
  };
}

/** Dashed frames behind the boxes of each named package, following the boxes as they move. */
export function packageFrames(nodes: readonly UmlFlowNode[]): PackageFlowNode[] {
  const byPkg = new Map<string, UmlFlowNode[]>();
  for (const n of nodes) {
    const pkg = n.data.box.pkg;
    if (pkg !== '') byPkg.set(pkg, [...(byPkg.get(pkg) ?? []), n]);
  }
  return [...byPkg].map(([pkg, members]) => {
    const minX = Math.min(...members.map((n) => n.position.x)) - FRAME_PAD;
    const minY = Math.min(...members.map((n) => n.position.y)) - FRAME_PAD;
    const maxX = Math.max(...members.map((n) => n.position.x + sizeOf(n).width)) + FRAME_PAD;
    const maxY = Math.max(...members.map((n) => n.position.y + sizeOf(n).height)) + FRAME_PAD;
    return {
      id: `pkg:${pkg}`,
      type: 'package',
      position: { x: minX, y: minY },
      width: maxX - minX,
      height: maxY - minY,
      data: { pkg },
      draggable: false,
      selectable: false,
      focusable: false,
      zIndex: -1,
      style: { pointerEvents: 'none' },
    };
  });
}
