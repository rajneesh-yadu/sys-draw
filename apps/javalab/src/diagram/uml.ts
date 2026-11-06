/**
 * Pure view model of the UML class diagram: what each box and line shows, derived from the
 * CodeModel (never saved). The React Flow components in this folder only draw what this returns.
 */
import type { CodeModel, Range, Relation, RelationKind, TypeModel, Visibility } from '@/core';
import { simpleName } from '@/model';

export const VISIBILITY_SYMBOL: Record<Visibility, string> = {
  public: '+',
  private: '-',
  protected: '#',
  package: '~',
};

const STEREOTYPE: Record<TypeModel['kind'], string | undefined> = {
  class: undefined,
  abstract: 'abstract',
  interface: 'interface',
  enum: 'enum',
  record: 'record',
  sealed: 'sealed',
};

export interface UmlMember {
  /** Stable within its box: `f:<name>` or `m:<index>`. */
  id: string;
  kind: 'field' | 'method' | 'constructor';
  visibility: Visibility;
  symbol: string;
  /** Text after the visibility symbol, e.g. `park(vehicle: Vehicle): int`. */
  text: string;
  /** UML: static members are underlined, abstract ones italic. */
  static: boolean;
  abstract: boolean;
  range: Range;
}

export interface UmlBox {
  fqn: string;
  name: string;
  pkg: string;
  file: string;
  range: Range;
  kind: TypeModel['kind'];
  /** Without guillemets: `interface`, `abstract`, `enum`, `record`, `sealed`; none for a class. */
  stereotype: string | undefined;
  /** Abstract classes and interfaces show their name in italics. */
  italicName: boolean;
  typeParams: string[];
  fields: UmlMember[];
  methods: UmlMember[];
}

export interface UmlLine {
  id: string;
  from: string;
  to: string;
  kind: RelationKind;
  label: string | undefined;
  fromMultiplicity: string | undefined;
  toMultiplicity: string | undefined;
}

/** Shorten type text for a box: `java.util.List<parking.Spot>` → `List<Spot>`. */
export function shortType(type: string): string {
  return type.replace(/[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+/g, (q) => simpleName(q));
}

export function toBox(t: TypeModel): UmlBox {
  const fields = t.fields.map<UmlMember>((f) => ({
    id: `f:${f.name}`,
    kind: 'field',
    visibility: f.visibility,
    symbol: VISIBILITY_SYMBOL[f.visibility],
    text: `${f.name}: ${shortType(f.type)}`,
    static: f.static,
    abstract: false,
    range: f.range,
  }));
  const methods = t.methods.map<UmlMember>((m, i) => {
    const params = m.params.map((p) => `${p.name}: ${shortType(p.type)}`).join(', ');
    const ctor = m.returns === '';
    return {
      id: `m:${i}`,
      kind: ctor ? 'constructor' : 'method',
      visibility: m.visibility,
      symbol: VISIBILITY_SYMBOL[m.visibility],
      text: ctor ? `${m.name}(${params})` : `${m.name}(${params}): ${shortType(m.returns)}`,
      static: m.static,
      abstract: m.abstract,
      range: m.range,
    };
  });
  return {
    fqn: t.fqn,
    name: t.name,
    pkg: t.pkg,
    file: t.file,
    range: t.range,
    kind: t.kind,
    stereotype: STEREOTYPE[t.kind],
    italicName: t.kind === 'abstract' || t.kind === 'interface',
    typeParams: t.typeParams,
    fields,
    methods,
  };
}

export function toLine(r: Relation, i: number): UmlLine {
  return {
    id: `${r.kind}:${r.from}->${r.to}:${r.label ?? ''}:${i}`,
    from: r.from,
    to: r.to,
    kind: r.kind,
    label: r.label,
    fromMultiplicity: r.multiplicity?.from,
    toMultiplicity: r.multiplicity?.to,
  };
}

export interface DiagramFilter {
  /** Hide dashed dependency lines (they get noisy fast). */
  hideDependencies: boolean;
  /** Show only the types of this package; undefined = all packages. */
  pkg: string | undefined;
}

export const DEFAULT_FILTER: DiagramFilter = { hideDependencies: false, pkg: undefined };

export interface UmlView {
  boxes: UmlBox[];
  lines: UmlLine[];
  /** Every package in the model (for the filter), sorted; '' is the default package. */
  packages: string[];
}

export function buildView(model: CodeModel, filter: DiagramFilter = DEFAULT_FILTER): UmlView {
  const packages = [...new Set(model.types.map((t) => t.pkg))].sort();
  const types =
    filter.pkg === undefined ? model.types : model.types.filter((t) => t.pkg === filter.pkg);
  const shown = new Set(types.map((t) => t.fqn));
  const lines = model.relations
    .map(toLine)
    .filter((l) => shown.has(l.from) && shown.has(l.to) && l.from !== l.to)
    .filter((l) => !(filter.hideDependencies && l.kind === 'dependency'));
  return { boxes: types.map(toBox), lines, packages };
}

export interface DiagramHighlight {
  fqn: string;
  memberId: string | undefined;
}

/** The innermost type (and its member) whose range contains `line` of `file`. */
export function findAtCursor(
  model: CodeModel,
  file: string,
  line: number,
): DiagramHighlight | undefined {
  const inside = (r: Range) => r.startLine <= line && line <= r.endLine;
  const size = (r: Range) => r.endLine - r.startLine;
  let best: TypeModel | undefined;
  for (const t of model.types) {
    if (t.file === file && inside(t.range) && (!best || size(t.range) <= size(best.range))) {
      best = t;
    }
  }
  if (!best) return undefined;
  const box = toBox(best);
  const member = [...box.fields, ...box.methods].find((m) => inside(m.range));
  return { fqn: best.fqn, memberId: member?.id };
}

export interface CodeTarget {
  file: string;
  range: Range;
}

/** Where a click on a line takes the code: the field it comes from, else the source type's header. */
export function lineTarget(model: CodeModel, line: UmlLine): CodeTarget | undefined {
  const from = model.types.find((t) => t.fqn === line.from);
  if (!from) return undefined;
  const field = line.label ? from.fields.find((f) => f.name === line.label) : undefined;
  if (field) return { file: from.file, range: field.range };
  return { file: from.file, range: headerRange(from.range) };
}

/** The first line of a declaration (selecting a whole class body is not useful). */
export function headerRange(r: Range): Range {
  return r.endLine === r.startLine ? r : { ...r, endLine: r.startLine, endColumn: r.startColumn };
}

// ---------- Sizes (estimates for layout; React Flow measures the real DOM in the browser) ----------

export const BOX_MIN_WIDTH = 160;
export const BOX_MAX_WIDTH = 340;
const CHAR_PX = 6.6; // 11px monospace
const ROW_PX = 17;
const HEADER_PX = 34;
const STEREO_PX = 13;
const SECTION_PAD_PX = 8;

export function boxSize(box: UmlBox, collapsed: boolean): { width: number; height: number } {
  const header = HEADER_PX + (box.stereotype ? STEREO_PX : 0);
  const rows = [...box.fields, ...box.methods];
  const params = box.typeParams.length ? box.typeParams.join(', ').length + 2 : 0;
  const longest = Math.max(box.name.length + params + 4, ...rows.map((r) => r.text.length + 3));
  const width = Math.round(
    Math.min(BOX_MAX_WIDTH, Math.max(BOX_MIN_WIDTH, longest * CHAR_PX + 24)),
  );
  if (collapsed) return { width, height: header };
  const rowsHeight = (Math.max(1, box.fields.length) + Math.max(1, box.methods.length)) * ROW_PX;
  return { width, height: header + rowsHeight + 2 * SECTION_PAD_PX };
}
