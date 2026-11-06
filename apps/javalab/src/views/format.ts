/** Shared text helpers for the execution views. */
import type { HeapObject, Value } from '@/core';

/** `demo.Counter` → `Counter`, `java.lang.String[]` → `String[]`, `Outer$Inner` → `Outer.Inner`. */
export function shortClass(cls: string): string {
  const generic = cls.indexOf('<');
  const base = generic < 0 ? cls : cls.slice(0, generic);
  return (base.slice(base.lastIndexOf('.') + 1) + (generic < 0 ? '' : cls.slice(generic))).replace(
    /\$/g,
    '.',
  );
}

/** Primitive and null values as Java source would write them. Refs return null (drawn as arrows). */
export function primitiveText(v: Value): string | null {
  if (v.k === 'null') return 'null';
  if (v.k === 'ref') return null;
  if (v.type === 'char') return `'${String(v.v)}'`;
  if (v.type === 'long' && typeof v.v === 'number') return `${v.v}L`;
  if (v.type === 'float') return `${v.v}f`;
  return String(v.v);
}

/** A short inline description of an object (for strings: the quoted text). */
export function objectPreview(o: HeapObject): string {
  switch (o.kind) {
    case 'string':
      return JSON.stringify(o.text ?? '');
    case 'boxed': {
      const v = o.fields?.value;
      return v ? (primitiveText(v) ?? shortClass(o.cls)) : shortClass(o.cls);
    }
    case 'array':
      return `${shortClass(o.cls).replace(/\[\]$/, '')}[${o.elements?.length ?? 0}]`;
    default:
      return shortClass(o.cls);
  }
}
