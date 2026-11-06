/**
 * Object diagram data: the program's own objects at the current step as UML object boxes
 * (`a, b : Counter`) with attribute values and links. JDK objects (strings, arrays, boxed values)
 * appear as attribute values, not boxes. Positions are a fixed grid, so the picture is the same
 * every time a step is shown.
 */
import type { HeapObject, Value } from '@/core';
import { compareHeapIds, type ExecState } from '@/trace';
import { objectPreview, primitiveText, shortClass } from '../format';

export interface ObjectBoxView {
  id: string;
  /** Names that refer to it in the current thread's stack (top frame first), e.g. ['a', 'b']. */
  names: string[];
  cls: string;
  attrs: { name: string; text: string }[];
  collectable: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface ObjectLinkView {
  from: string;
  to: string;
  label: string;
}
export interface ObjectDiagramModel {
  boxes: ObjectBoxView[];
  links: ObjectLinkView[];
  width: number;
  height: number;
}

export const OBJ = { w: 190, header: 24, row: 16, pad: 6, gapX: 60, gapY: 40, cols: 3 } as const;

/** Program objects: plain objects whose class is not from the JDK. */
export function isProgramObject(o: HeapObject): boolean {
  return o.kind === 'object' && !/^(java|javax|jdk|sun)\./.test(o.cls);
}

function attrText(v: Value, heap: ExecState['heap'], shown: ReadonlySet<string>): string {
  const p = primitiveText(v);
  if (p !== null) return p;
  if (v.k !== 'ref') return '';
  if (shown.has(v.id)) return '→';
  const target = heap.get(v.id);
  return target ? objectPreview(target) : v.id;
}

export function objectDiagram(s: ExecState): ObjectDiagramModel {
  const ids = [...s.heap.keys()]
    .filter((id) => isProgramObject(s.heap.get(id)!))
    .sort(compareHeapIds);
  const shown = new Set(ids);

  const names = new Map<string, string[]>();
  for (const f of s.stacks.get(s.step.threadId) ?? []) {
    const add = (id: string, name: string) => {
      const list = names.get(id) ?? [];
      if (!list.includes(name)) list.push(name);
      names.set(id, list);
    };
    if (f.thisRef !== undefined && f === s.stacks.get(s.step.threadId)?.[0]) add(f.thisRef, 'this');
    for (const l of f.locals) if (l.value.k === 'ref') add(l.value.id, l.name);
  }

  // Rows sized by the tallest box in them.
  const raw = ids.map((id) => {
    const o = s.heap.get(id)!;
    const attrs = Object.entries(o.fields ?? {}).map(([name, v]) => ({
      name,
      text: attrText(v, s.heap, shown),
    }));
    return { id, o, attrs, h: OBJ.header + OBJ.pad * 2 + Math.max(1, attrs.length) * OBJ.row };
  });
  const boxes: ObjectBoxView[] = [];
  let y = 0;
  for (let r = 0; r * OBJ.cols < raw.length; r++) {
    const row = raw.slice(r * OBJ.cols, r * OBJ.cols + OBJ.cols);
    const rowH = Math.max(...row.map((b) => b.h));
    row.forEach((b, c) =>
      boxes.push({
        id: b.id,
        names: names.get(b.id) ?? [],
        cls: shortClass(b.o.cls),
        attrs: b.attrs,
        collectable: s.collectable.has(b.id),
        x: c * (OBJ.w + OBJ.gapX),
        y,
        w: OBJ.w,
        h: b.h,
      }),
    );
    y += rowH + OBJ.gapY;
  }

  const links: ObjectLinkView[] = [];
  for (const id of ids) {
    for (const [name, v] of Object.entries(s.heap.get(id)!.fields ?? {})) {
      if (v.k === 'ref' && shown.has(v.id)) links.push({ from: id, to: v.id, label: name });
    }
  }
  const cols = Math.min(OBJ.cols, ids.length);
  return {
    boxes,
    links,
    width: cols === 0 ? 0 : cols * OBJ.w + (cols - 1) * OBJ.gapX,
    height: Math.max(0, y - OBJ.gapY),
  };
}

/** UML object title: `a, b : Counter`, or `@4 : Counter` when nothing in the stack names it. */
export function objectTitle(b: Pick<ObjectBoxView, 'id' | 'names' | 'cls'>): string {
  return `${b.names.length > 0 ? b.names.join(', ') : b.id} : ${b.cls}`;
}
