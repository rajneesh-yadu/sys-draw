/**
 * The planner: turns one diagram edit into minimal text edits on the board's files. It reads the
 * CodeModel (what exists) and a fresh CST of each file it touches (exact offsets), and never
 * rewrites a whole file. Anything it can't do safely is refused with a readable reason.
 */
import type { CodeModel, MethodModel, SourceFile, TypeModel, Visibility } from '@/core';
import { tokensIn, type CstNode, type IToken } from '../cst';
import { JAVA_LANG } from '../java-lang';
import { parseFile } from '../syntax';
import { parseTypeRef, type TypeRef } from '../types';
import { clashes, importEdits } from './imports';
import {
  declaratorsOf,
  endOf,
  locateType,
  methodNameOf,
  modifiersOf,
  startOf,
  type MemberLoc,
  type TypeLoc,
} from './locate';
import {
  blockRemoval,
  defaultValue,
  indentAt,
  indentBlock,
  indentUnit,
  isIdentifier,
  lineEnd,
  lineStart,
  lowerFirst,
  offsetAt,
  plural,
  singular,
  upperFirst,
  wordRemoval,
  type TextEdit,
} from './text';
import type { DiagramEdit, MemberRef } from './types';

export class PlanError extends Error {}

export interface Plan {
  label: string;
  edits: Map<string, TextEdit[]>;
  created: SourceFile[];
  /** Checks the re-parsed model; returns a problem, or undefined when the edit landed. */
  expect(model: CodeModel): string | undefined;
}

const fail = (reason: string): never => {
  throw new PlanError(reason);
};

const JAVA_UTIL = new Set(
  (
    'List ArrayList LinkedList Map HashMap LinkedHashMap TreeMap Set HashSet LinkedHashSet TreeSet ' +
    'Queue Deque ArrayDeque PriorityQueue Optional Collection Iterator Objects UUID Collections ' +
    'Arrays SortedMap SortedSet NavigableMap NavigableSet EnumMap EnumSet Stack Vector'
  ).split(' '),
);

const VIS_WORDS = new Set(['public', 'protected', 'private']);
const MOD_ORDER = [
  'public',
  'protected',
  'private',
  'abstract',
  'default',
  'static',
  'final',
  'transient',
  'volatile',
  'synchronized',
  'native',
  'strictfp',
];
const rank = (w: string) => {
  const i = MOD_ORDER.indexOf(w);
  return i === -1 ? MOD_ORDER.length : i;
};

const visWord = (v: Visibility | undefined) => (!v || v === 'package' ? '' : `${v} `);

/** `T extends Comparable<T>` → `T`. */
const typeParamName = (p: string) => /^[\w$]+/.exec(p)?.[0] ?? p;

function namesIn(ref: TypeRef, out: string[] = []): string[] {
  out.push(ref.name);
  for (const a of ref.args) namesIn(a, out);
  return out;
}

/** Plain-looking Java type text (no statements smuggled in). */
function checkTypeText(text: string, what: string): string {
  const t = text.trim();
  if (!t) fail(`${what} is empty`);
  if (!/^[\w$.<>[\], ?&@]+$/.test(t) || !parseTypeRef(t)) fail(`"${t}" is not a Java type`);
  return t;
}

function checkName(name: string, what: string): string {
  const n = name.trim();
  if (!isIdentifier(n)) fail(`"${n}" is not a valid ${what} name`);
  return n;
}

interface FileCtx {
  src: string;
  cst: CstNode;
}

interface Spot {
  start: number;
  end: number;
  lead: string;
  trail: string;
  parts: { text: string; blank: boolean }[];
  /** After an existing member (a method there starts with a blank line). */
  anchored: boolean;
  extra?: TextEdit | undefined;
}

export class Planner {
  private parsed = new Map<string, FileCtx>();
  readonly edits = new Map<string, TextEdit[]>();
  readonly created: SourceFile[] = [];

  constructor(
    readonly files: readonly SourceFile[],
    readonly model: CodeModel,
  ) {}

  type(fqn: string): TypeModel {
    return this.model.types.find((t) => t.fqn === fqn) ?? fail(`No type "${fqn}" on this board`);
  }

  file(path: string): FileCtx {
    const cached = this.parsed.get(path);
    if (cached) return cached;
    const f = this.files.find((x) => x.path === path) ?? fail(`No file "${path}" in this board`);
    const r = parseFile(path, f.content);
    if (!r.ok) {
      return fail(
        `Fix the syntax error in ${path} (line ${r.diagnostic.range.startLine}) before editing it from the diagram`,
      );
    }
    const ctx = { src: f.content, cst: r.cst };
    this.parsed.set(path, ctx);
    return ctx;
  }

  loc(t: TypeModel): TypeLoc {
    const inner = t.pkg ? t.fqn.slice(t.pkg.length + 1) : t.fqn;
    return locateType(this.file(t.file).cst, inner) ?? fail(`Can't find ${t.name} in ${t.file}`);
  }

  add(path: string, ...edits: TextEdit[]): void {
    const list = this.edits.get(path) ?? [];
    list.push(...edits);
    this.edits.set(path, list);
  }

  /** How `from`'s file writes the type `to` (simple, Outer.Inner, or qualified) and what to import. */
  refText(from: TypeModel, to: TypeModel): { text: string; imports: string[] } {
    if (to.pkg === '' && from.pkg !== '') {
      fail(`${to.name} is in the default package; types in packages can't use it`);
    }
    const path = (t: TypeModel) => (t.pkg ? t.fqn.slice(t.pkg.length + 1) : t.fqn).split('$');
    const segs = path(to);
    const top = segs[0]!;
    if (from.pkg === to.pkg && path(from)[0] === top && segs.length > 1) {
      return { text: segs.slice(1).join('.'), imports: [] };
    }
    const qualifiedTop = to.pkg ? `${to.pkg}.${top}` : top;
    if (to.pkg !== from.pkg && clashes(this.file(from.file).cst, qualifiedTop)) {
      return { text: `${to.pkg}.${segs.join('.')}`, imports: [] };
    }
    return { text: segs.join('.'), imports: to.pkg !== from.pkg ? [qualifiedTop] : [] };
  }

  /** `Box<Object>` for a generic board type (its parameters are not known here). */
  withArgs(text: string, t: TypeModel): string {
    return t.typeParams.length ? `${text}<${t.typeParams.map(() => 'Object').join(', ')}>` : text;
  }

  /** Imports that type text written in `owner` needs: board types, java.util, or `hint`'s imports. */
  importsFor(owner: TypeModel, typeText: string, hint?: TypeModel): string[] {
    const ref = parseTypeRef(typeText);
    if (!ref) return [];
    const params = new Set(owner.typeParams.map(typeParamName));
    const out: string[] = [];
    for (const name of namesIn(ref)) {
      if (name.includes('.') || params.has(name) || JAVA_LANG.has(name)) continue;
      const board = this.model.types.filter((t) => t.name === name && !t.fqn.includes('$'));
      if (board.some((t) => t.pkg === owner.pkg)) continue;
      if (board.length === 1) {
        if (board[0]!.pkg) out.push(`${board[0]!.pkg}.${name}`);
        continue;
      }
      if (hint) {
        const m = new RegExp(`^\\s*import\\s+([\\w.]+\\.${name})\\s*;`, 'm').exec(
          this.file(hint.file).src,
        );
        if (m) {
          out.push(m[1]!);
          continue;
        }
      }
      if (JAVA_UTIL.has(name)) out.push(`java.util.${name}`);
    }
    return out;
  }

  addImports(t: TypeModel, needed: readonly string[]): void {
    const { src, cst } = this.file(t.file);
    this.add(t.file, ...importEdits(src, cst, needed));
  }

  memberIndent(src: string, loc: TypeLoc): string {
    const ti = indentAt(src, startOf(loc.node));
    const firstMember = loc.members[0];
    const firstConst = loc.enumConstants[0];
    const at = firstMember ? firstMember.start : firstConst ? startOf(firstConst) : undefined;
    if (at !== undefined && lineStart(src, at) > loc.lcurly) return indentAt(src, at);
    return ti + indentUnit(src);
  }

  /**
   * Insert member blocks (unindented lines) into a type: fields after the last field (or before
   * the first member), methods after the last method/constructor (or after the fields). Blocks
   * that land at the same spot are merged so they read top to bottom.
   */
  insertMembers(t: TypeModel, blocks: { lines: string[]; group: 'field' | 'method' }[]): void {
    const { src } = this.file(t.file);
    const loc = this.loc(t);
    const mi = this.memberIndent(src, loc);
    const ti = indentAt(src, startOf(loc.node));
    const spots: Spot[] = [];
    const place = (s: Omit<Spot, 'parts'>, text: string, blank: boolean) => {
      const same = spots.find((x) => x.start === s.start && x.end === s.end);
      if (same) same.parts.push({ text, blank });
      else spots.push({ ...s, parts: [{ text, blank }] });
    };
    const lastOf = (kinds: MemberLoc['kind'][]) =>
      [...loc.members].reverse().find((m) => kinds.includes(m.kind));

    for (const block of blocks) {
      const text = indentBlock(block.lines, mi);
      const anchor =
        block.group === 'field'
          ? lastOf(['field'])
          : (lastOf(['method', 'ctor']) ?? lastOf(['field']) ?? lastOf(['other', 'type']));
      const blank = block.group === 'method' || (anchor !== undefined && anchor.kind !== 'field');
      if (anchor) {
        const le = lineEnd(src, anchor.end);
        if (loc.rcurly < le) {
          const s = { start: anchor.end, end: loc.rcurly, lead: '\n', trail: `\n${ti}` };
          place({ ...s, anchored: true }, text, blank);
        } else {
          place({ start: le, end: le, lead: '\n', trail: '', anchored: true }, text, blank);
        }
        continue;
      }
      const first = loc.members[0];
      if (block.group === 'field' && first && lineStart(src, first.start) > loc.lcurly) {
        const at = lineStart(src, first.start);
        place({ start: at, end: at, lead: '', trail: '\n\n', anchored: false }, text, false);
        continue;
      }
      // No members to anchor to: right after `{` (enums: after the constants and their `;`).
      let after = loc.lcurly + 1;
      let semi = '';
      if (loc.form === 'enum') {
        if (loc.enumSemicolon !== undefined) after = loc.enumSemicolon + 1;
        else {
          after = loc.enumConstantsEnd ?? after;
          semi = ';';
        }
      }
      const constants = loc.form === 'enum' && loc.enumConstants.length > 0;
      const gap = constants ? '\n' : '';
      // An enum without constants still needs its `;`, on a line of its own.
      const ownLine = semi && !constants ? `\n${mi};\n` : '';
      const inline = ownLine ? '' : semi;
      if (lineStart(src, loc.rcurly) <= after) {
        // `{}` or `{ A, B }` on one line: open it up.
        const lead = ownLine ? `${ownLine}\n` : `${inline}\n${gap}`;
        const s = { start: after, end: loc.rcurly, lead, trail: `\n${ti}`, anchored: false };
        place(s, text, block.group === 'method');
      } else {
        const le = lineEnd(src, after);
        const extra: TextEdit | undefined = inline
          ? { start: after, end: after, text: inline }
          : undefined;
        const lead = ownLine ? `${ownLine}\n` : `\n${gap}`;
        place(
          { start: le, end: le, lead, trail: '', extra, anchored: false },
          text,
          block.group === 'method',
        );
      }
    }
    for (const s of spots) {
      const body = s.parts
        .map((x, i) => (i === 0 ? x.text : `\n${x.blank ? '\n' : ''}${x.text}`))
        .join('');
      const firstBlank = s.anchored && s.parts[0]!.blank ? '\n' : '';
      if (s.extra) this.add(t.file, s.extra);
      this.add(t.file, { start: s.start, end: s.end, text: s.lead + firstBlank + body + s.trail });
    }
  }

  /** The CST node of a member, and what it is. */
  memberNode(
    t: TypeModel,
    ref: MemberRef,
  ): { node: CstNode; kind: 'field' | 'method' | 'ctor' | 'component' | 'constant' } {
    const { src } = this.file(t.file);
    const loc = this.loc(t);
    if (ref.kind === 'field') {
      const f =
        t.fields.find((x) => x.name === ref.name) ?? fail(`${t.name} has no field "${ref.name}"`);
      const at = offsetAt(src, f.range.startLine, f.range.startColumn);
      const comp = loc.recordComponents.find((c) => startOf(c) === at);
      if (comp) return { node: comp, kind: 'component' };
      const constant = loc.enumConstants.find((c) => startOf(c) === at);
      if (constant) return { node: constant, kind: 'constant' };
      const m = loc.members.find((x) => x.start === at && x.kind === 'field');
      return m
        ? { node: m.node, kind: 'field' }
        : fail(`Can't find field ${ref.name} in ${t.file}`);
    }
    const method = t.methods[ref.index] ?? fail(`${t.name} has no method #${ref.index}`);
    const at = offsetAt(src, method.range.startLine, method.range.startColumn);
    const m = loc.members.find((x) => x.start === at && (x.kind === 'method' || x.kind === 'ctor'));
    return m
      ? { node: m.node, kind: m.kind === 'ctor' ? 'ctor' : 'method' }
      : fail(`Can't find ${method.name} in ${t.file}`);
  }
}

// ---------- shared ----------

const isInterface = (t: TypeModel) => t.kind === 'interface';
const isAbstract = (t: TypeModel) => t.modifiers.includes('abstract') || isInterface(t);
const describeKind = (t: TypeModel) =>
  t.kind === 'abstract'
    ? 'an abstract class'
    : t.kind === 'interface'
      ? 'an interface'
      : t.kind === 'enum'
        ? 'an enum'
        : `a ${t.kind === 'sealed' ? 'sealed class' : t.kind}`;

function paramList(params: readonly { name: string; type: string }[]): string {
  return params.map((p) => `${p.type} ${p.name}`).join(', ');
}

/** `header {`, the body (default: return a default value), `}` — unindented, inner lines one unit in. */
function methodBlock(header: string, returns: string, unit: string, body?: string[]): string[] {
  const lines = body ?? (returns && returns !== 'void' ? [`return ${defaultValue(returns)};`] : []);
  return [`${header} {`, ...lines.map((l) => unit + l), '}'];
}

/** Supertypes on the board, transitively (FQNs). */
function supertypes(model: CodeModel, fqn: string, seen = new Set<string>()): Set<string> {
  const t = model.types.find((x) => x.fqn === fqn);
  if (!t) return seen;
  for (const s of [t.extends, ...t.implements]) {
    if (s && !seen.has(s) && model.types.some((x) => x.fqn === s)) {
      seen.add(s);
      supertypes(model, s, seen);
    }
  }
  return seen;
}

const sig = (m: MethodModel) => `${m.name}/${m.params.length}`;

/** Abstract methods `from` must implement once it extends/implements `to` (matched by name and arity). */
function methodsToImplement(
  model: CodeModel,
  from: TypeModel,
  to: TypeModel,
): { m: MethodModel; owner: TypeModel }[] {
  const concrete = new Set(from.methods.map(sig));
  const abstract = new Map<string, { m: MethodModel; owner: TypeModel }>();
  const chain = [to.fqn, ...supertypes(model, to.fqn)];
  if (from.extends) chain.push(from.extends, ...supertypes(model, from.extends));
  for (const fqn of chain) {
    const t = model.types.find((x) => x.fqn === fqn);
    if (!t) continue;
    for (const m of t.methods) {
      if (m.returns === '' || m.static) continue;
      if (!m.abstract) concrete.add(sig(m));
      else if (!abstract.has(sig(m))) abstract.set(sig(m), { m, owner: t });
    }
  }
  return [...abstract.values()].filter((x) => !concrete.has(sig(x.m)));
}

/** Type parameters of a generic supertype become Object (we write `implements Repo<Object>`). */
function substitute(text: string, owner: TypeModel): string {
  let out = text;
  for (const p of owner.typeParams.map(typeParamName)) {
    out = out.replace(new RegExp(`(?<![\\w$.])${p}(?![\\w$])`, 'g'), 'Object');
  }
  return out;
}

function commaRemoval(elems: readonly CstNode[], i: number): TextEdit {
  const el = elems[i]!;
  const next = elems[i + 1];
  const prev = elems[i - 1];
  if (next) return { start: startOf(el), end: startOf(next), text: '' };
  if (prev) return { start: endOf(prev), end: endOf(el), text: '' };
  return { start: startOf(el), end: endOf(el), text: '' };
}

const typeIn = (m: CodeModel, fqn: string) => m.types.find((x) => x.fqn === fqn);

type Done = (label: string, expect: Plan['expect']) => Plan;

// ---------- operations ----------

/** Plan one diagram edit. Throws `PlanError` with a readable reason when it can't be done. */
export function planEdit(files: readonly SourceFile[], model: CodeModel, edit: DiagramEdit): Plan {
  const p = new Planner(files, model);
  const done: Done = (label, expect) => ({ label, edits: p.edits, created: p.created, expect });
  switch (edit.op) {
    case 'add-type':
      return addType(p, edit, done);
    case 'add-field':
      return addField(p, edit, done);
    case 'add-method':
      return addMethod(p, edit, done);
    case 'rename-member':
      return renameMember(p, edit, done);
    case 'delete-member':
      return deleteMember(p, edit, done);
    case 'set-modifiers':
      return setModifiers(p, edit, done);
    case 'add-relation':
      return addRelation(p, edit, done);
  }
}

type Op<K extends DiagramEdit['op']> = Extract<DiagramEdit, { op: K }>;

function addType(p: Planner, edit: Op<'add-type'>, done: Done): Plan {
  const name = checkName(edit.name, 'type');
  const pkg = edit.pkg.trim();
  if (pkg && !pkg.split('.').every(isIdentifier)) fail(`"${pkg}" is not a valid package name`);
  const fqn = pkg ? `${pkg}.${name}` : name;
  if (p.model.types.some((t) => t.fqn === fqn)) fail(`${fqn} already exists`);
  const path = `${pkg ? `${pkg.replace(/\./g, '/')}/` : ''}${name}.java`;
  if (p.files.some((f) => f.path === path)) fail(`${path} already exists`);
  const head = {
    class: `class ${name}`,
    abstract: `abstract class ${name}`,
    interface: `interface ${name}`,
    enum: `enum ${name}`,
    record: `record ${name}()`,
  }[edit.kind];
  p.created.push({ path, content: `${pkg ? `package ${pkg};\n\n` : ''}public ${head} {\n}\n` });
  return done(`Add ${edit.kind} ${name}`, (m) =>
    typeIn(m, fqn) ? undefined : `${fqn} did not appear`,
  );
}

function addField(p: Planner, edit: Op<'add-field'>, done: Done): Plan {
  const t = p.type(edit.type);
  const name = checkName(edit.name, 'field');
  const type = checkTypeText(edit.fieldType, 'The field type');
  if (type === 'void') fail("A field can't be void");
  if (t.fields.some((f) => f.name === name)) fail(`${t.name} already has a field "${name}"`);
  const loc = p.loc(t);
  if (loc.form === 'record' && !edit.static) {
    // Records have no instance fields: a new instance field is a new component.
    const last = loc.recordComponents[loc.recordComponents.length - 1];
    const at = last ? endOf(last) : startOf(loc.recordHeader!) + 1;
    p.add(t.file, { start: at, end: at, text: `${last ? ', ' : ''}${type} ${name}` });
  } else if (loc.form === 'interface') {
    p.insertMembers(t, [{ lines: [`${type} ${name} = ${defaultValue(type)};`], group: 'field' }]);
  } else {
    const mods = `${visWord(edit.visibility ?? 'private')}${edit.static ? 'static ' : ''}${edit.final ? 'final ' : ''}`;
    const init = edit.static && edit.final ? ` = ${defaultValue(type)}` : '';
    p.insertMembers(t, [{ lines: [`${mods}${type} ${name}${init};`], group: 'field' }]);
  }
  p.addImports(t, p.importsFor(t, type));
  return done(`Add field ${name} to ${t.name}`, (m) =>
    typeIn(m, t.fqn)?.fields.some((f) => f.name === name)
      ? undefined
      : `Field ${name} did not appear in ${t.name}`,
  );
}

function addMethod(p: Planner, edit: Op<'add-method'>, done: Done): Plan {
  const t = p.type(edit.type);
  const name = checkName(edit.name, 'method');
  const ctor = name === t.name;
  const params = (edit.params ?? []).map((x) => ({
    name: checkName(x.name, 'parameter'),
    type: checkTypeText(x.type, `The type of parameter ${x.name}`),
  }));
  if (new Set(params.map((x) => x.name)).size !== params.length) {
    fail('Two parameters have the same name');
  }
  const returns = ctor ? '' : checkTypeText(edit.returns?.trim() || 'void', 'The return type');
  const types = params.map((x) => x.type).join(', ');
  if (t.methods.some((m) => m.name === name && m.params.map((x) => x.type).join(', ') === types)) {
    fail(`${t.name} already has ${name}(${types})`);
  }
  const loc = p.loc(t);
  const unit = indentUnit(p.file(t.file).src);
  const sigText = `${name}(${paramList(params)})`;
  let lines: string[];
  if (ctor) {
    if (loc.form === 'interface') fail('Interfaces have no constructors');
    if (edit.static || edit.abstract) fail("A constructor can't be static or abstract");
    const vis = edit.visibility ?? (loc.form === 'enum' ? 'package' : 'public');
    lines = methodBlock(`${visWord(vis)}${sigText}`, '', unit);
  } else if (loc.form === 'interface') {
    if (edit.visibility === 'protected' || edit.visibility === 'package') {
      fail('Interface methods are public (or private with a body)');
    }
    const abstract = edit.abstract ?? (!edit.static && edit.visibility !== 'private');
    if (abstract && (edit.static || edit.visibility === 'private')) {
      fail("An abstract interface method can't be static or private");
    }
    const kw = edit.static ? 'static ' : edit.visibility === 'private' ? 'private ' : 'default ';
    lines = abstract
      ? [`${returns} ${sigText};`]
      : methodBlock(`${kw}${returns} ${sigText}`, returns, unit);
  } else if (edit.abstract) {
    if (!t.modifiers.includes('abstract')) {
      fail(`Make ${t.name} abstract before adding abstract methods`);
    }
    if (edit.static) fail("A method can't be both static and abstract");
    if (edit.visibility === 'private') fail("An abstract method can't be private");
    lines = [`${visWord(edit.visibility ?? 'public')}abstract ${returns} ${sigText};`];
  } else {
    lines = methodBlock(
      `${visWord(edit.visibility ?? 'public')}${edit.static ? 'static ' : ''}${returns} ${sigText}`,
      returns,
      unit,
    );
  }
  p.insertMembers(t, [{ lines, group: 'method' }]);
  p.addImports(
    t,
    [...params.map((x) => x.type), returns].flatMap((x) => (x ? p.importsFor(t, x) : [])),
  );
  return done(`Add ${ctor ? 'constructor' : 'method'} ${name} to ${t.name}`, (m) =>
    typeIn(m, t.fqn)?.methods.some((x) => x.name === name && x.params.length === params.length)
      ? undefined
      : `${name} did not appear in ${t.name}`,
  );
}

function renameMember(p: Planner, edit: Op<'rename-member'>, done: Done): Plan {
  const t = p.type(edit.type);
  const ref = edit.member;
  const to = checkName(edit.to, ref.kind === 'field' ? 'field' : 'method');
  const { node, kind } = p.memberNode(t, ref);
  if (kind === 'ctor') fail('Rename the class instead (rename its file in the file tree)');
  const tokens = tokensIn(p.loc(t).node);
  const at = (tk: IToken) => ({
    start: tk.startOffset,
    end: tk.startOffset + tk.image.length,
    text: to,
  });

  if (ref.kind === 'field') {
    const old = ref.name;
    if (old === to) return done(`Rename ${old}`, () => undefined);
    if (t.fields.some((f) => f.name === to)) fail(`${t.name} already has a field "${to}"`);
    if (tokens.some((tk) => tk.image === to)) fail(`"${to}" is already used in ${t.name}`);
    const decl =
      kind === 'field'
        ? declaratorsOf(node).find((d) => d.name.image === old)?.name
        : tokensIn(node).find((tk) => tk.image === old);
    if (!decl) fail(`Can't find the declaration of ${old}`);
    // The declaration, `this.old` and unqualified uses in the type. Parameters and locals with the
    // same name are renamed with it, which keeps the code meaning the same.
    tokens.forEach((tk, i) => {
      if (tk.image !== old) return;
      if (tk !== decl) {
        const prev = tokens[i - 1]?.image;
        if (tokens[i + 1]?.image === '(') return; // a method call with the same name
        if (prev === '::') return;
        if (prev === '.' && tokens[i - 2]?.image !== 'this') return; // other.old: owner unknown
      }
      p.add(t.file, at(tk));
    });
    return done(`Rename ${t.name}.${old} → ${to}`, (m) =>
      typeIn(m, t.fqn)?.fields.some((f) => f.name === to)
        ? undefined
        : `${to} did not appear in ${t.name}`,
    );
  }

  const old = t.methods[ref.index]!.name;
  if (old === to) return done(`Rename ${old}`, () => undefined);
  if (to === t.name) fail("A method can't have the class's name");
  if (t.methods.some((m) => m.name === to)) fail(`${t.name} already has a method "${to}"`);
  const nameTok = methodNameOf(node) ?? fail(`Can't find the name of ${old}`);
  p.add(t.file, at(nameTok));
  // Calls inside the type follow, unless the name is overloaded (we can't tell which one is meant).
  if (t.methods.filter((m) => m.name === old).length === 1) {
    tokens.forEach((tk, i) => {
      if (tk === nameTok || tk.image !== old) return;
      const prev = tokens[i - 1]?.image;
      const byThis = tokens[i - 2]?.image === 'this';
      const call = tokens[i + 1]?.image === '(' && (prev !== '.' || byThis);
      const methodRef = prev === '::' && byThis;
      if (call || methodRef) p.add(t.file, at(tk));
    });
  }
  return done(`Rename ${t.name}.${old}() → ${to}()`, (m) =>
    typeIn(m, t.fqn)?.methods.some((x) => x.name === to)
      ? undefined
      : `${to} did not appear in ${t.name}`,
  );
}

function deleteMember(p: Planner, edit: Op<'delete-member'>, done: Done): Plan {
  const t = p.type(edit.type);
  const ref = edit.member;
  const { node, kind } = p.memberNode(t, ref);
  const { src } = p.file(t.file);
  const loc = p.loc(t);
  if (kind === 'component') {
    p.add(t.file, commaRemoval(loc.recordComponents, loc.recordComponents.indexOf(node)));
  } else if (kind === 'constant') {
    p.add(t.file, commaRemoval(loc.enumConstants, loc.enumConstants.indexOf(node)));
  } else if (kind === 'field' && ref.kind === 'field' && declaratorsOf(node).length > 1) {
    const decls = declaratorsOf(node);
    const i = decls.findIndex((d) => d.name.image === ref.name);
    p.add(
      t.file,
      commaRemoval(
        decls.map((d) => d.node),
        i,
      ),
    );
  } else {
    p.add(t.file, blockRemoval(src, startOf(node), endOf(node)));
  }

  if (ref.kind === 'field') {
    return done(`Delete ${t.name}.${ref.name}`, (m) =>
      typeIn(m, t.fqn)?.fields.some((f) => f.name === ref.name)
        ? `${ref.name} is still in ${t.name}`
        : undefined,
    );
  }
  const name = t.methods[ref.index]!.name;
  const before = t.methods.filter((m) => m.name === name).length;
  return done(`Delete ${t.name}.${name}()`, (m) =>
    (typeIn(m, t.fqn)?.methods.filter((x) => x.name === name).length ?? 0) < before
      ? undefined
      : `${name} is still in ${t.name}`,
  );
}

function setModifiers(p: Planner, edit: Op<'set-modifiers'>, done: Done): Plan {
  const t = p.type(edit.type);
  const ref = edit.member;
  const { node, kind } = p.memberNode(t, ref);
  const { mods, after } = modifiersOf(node);
  const words = mods.filter((x) => x.word !== undefined);
  const field = ref.kind === 'field' ? t.fields.find((f) => f.name === ref.name)! : undefined;
  const method = ref.kind === 'method' ? t.methods[ref.index]! : undefined;
  const member = (field ?? method)!;
  const finalNow = field ? field.final : words.some((x) => x.word === 'final');
  const want = {
    visibility: edit.visibility ?? member.visibility,
    static: edit.static ?? member.static,
    final: edit.final ?? finalNow,
  };
  if (
    want.visibility === member.visibility &&
    want.static === member.static &&
    want.final === finalNow
  ) {
    return done(`Change ${member.name}`, () => undefined);
  }
  if (kind === 'component') fail('Record components are always private final');
  if (kind === 'constant') fail('Enum constants are always public static final');
  if (isInterface(t))
    fail('Change interface members in the code (their modifiers are mostly implicit)');
  if (kind === 'field' && declaratorsOf(node).length > 1) {
    fail(`${member.name} is declared together with other fields; split the declaration first`);
  }
  if (kind === 'ctor' && (want.static || want.final))
    fail("A constructor can't be static or final");
  if (method?.abstract && (want.static || want.final || want.visibility === 'private')) {
    fail("An abstract method can't be static, final or private");
  }

  const { src } = p.file(t.file);
  const removed = new Set<(typeof words)[number]>();
  const edits: TextEdit[] = [];
  const remove = (w: (typeof words)[number]) => {
    removed.add(w);
    edits.push(wordRemoval(src, w.start, w.end));
  };
  const inserts: string[] = [];
  const currentVis = words.find((x) => VIS_WORDS.has(x.word!));
  if (want.visibility !== member.visibility) {
    if (want.visibility === 'package') {
      if (currentVis) remove(currentVis);
    } else if (currentVis) {
      edits.push({ start: currentVis.start, end: currentVis.end, text: want.visibility });
    } else inserts.push(want.visibility);
  }
  for (const k of ['static', 'final'] as const) {
    const has = words.find((x) => x.word === k);
    if (has && !want[k]) remove(has);
    if (!has && want[k]) inserts.push(k);
  }
  // New keywords go in canonical order among the ones that stay.
  const kept = words.filter((w) => !removed.has(w));
  for (const k of inserts) {
    const before = [...kept].reverse().find((w) => rank(w.word!) < rank(k));
    if (before) edits.push({ start: before.end, end: before.end, text: ` ${k}` });
    else {
      const at = kept[0]?.start ?? after;
      edits.push({ start: at, end: at, text: `${k} ` });
    }
  }
  p.add(t.file, ...edits);
  const line = member.range.startLine;
  return done(`Change ${t.name}.${member.name}`, (m) => {
    const nt = typeIn(m, t.fqn);
    const got = field
      ? nt?.fields.find((f) => f.name === member.name)
      : nt?.methods.find((x) => x.name === member.name && x.range.startLine === line);
    if (!got) return `${member.name} disappeared`;
    return got.visibility === want.visibility && got.static === want.static
      ? undefined
      : `${member.name} did not change`;
  });
}

function addRelation(p: Planner, edit: Op<'add-relation'>, done: Done): Plan {
  const a = p.type(edit.from);
  const b = p.type(edit.to);
  if (edit.kind === 'inheritance' || edit.kind === 'realization')
    return generalize(p, a, b, edit.kind, done);
  return hasA(p, a, b, edit, done);
}

function generalize(
  p: Planner,
  a: TypeModel,
  b: TypeModel,
  drawn: 'inheritance' | 'realization',
  done: Done,
): Plan {
  const loc = p.loc(a);
  const ref = p.refText(a, b);
  const typeRef = p.withArgs(ref.text, b);
  if (a.extends === b.fqn || a.implements.includes(b.fqn)) {
    fail(`${a.name} already ${a.extends === b.fqn ? 'extends' : 'implements'} ${b.name}`);
  }
  if (a.fqn === b.fqn || supertypes(p.model, b.fqn).has(a.fqn)) {
    fail(`${b.name} already inherits from ${a.name}; that would be a cycle`);
  }
  if (b.modifiers.includes('sealed') && !(b.permits ?? []).includes(a.fqn)) {
    fail(`${b.name} is sealed; add ${a.name} to its permits clause in the code first`);
  }
  let kind = drawn;
  if (isInterface(a)) {
    if (!isInterface(b)) fail(`${a.name} is an interface; it can only extend interfaces`);
    kind = 'inheritance';
    const clause = loc.extendsClause;
    p.add(
      a.file,
      clause
        ? { start: endOf(clause), end: endOf(clause), text: `, ${typeRef}` }
        : { start: loc.headerEnd, end: loc.headerEnd, text: ` extends ${typeRef}` },
    );
  } else if (drawn === 'inheritance') {
    if (a.kind === 'enum' || a.kind === 'record') {
      fail(`${a.name} is ${describeKind(a)}; it can't extend a class`);
    }
    if (a.extends) {
      fail(`${a.name} already extends ${a.extends.split('.').pop()}; a class has one superclass`);
    }
    if (isInterface(b)) fail(`${b.name} is an interface: draw a realization (implements) instead`);
    if (b.kind === 'enum' || b.kind === 'record') {
      fail(`${b.name} is ${describeKind(b)} and can't be extended`);
    }
    if (b.modifiers.includes('final')) fail(`${b.name} is final and can't be extended`);
    p.add(a.file, { start: loc.headerEnd, end: loc.headerEnd, text: ` extends ${typeRef}` });
  } else {
    if (!isInterface(b)) fail(`${b.name} is a class: draw inheritance (extends) instead`);
    const clause = loc.implementsClause;
    const at = loc.extendsClause ? endOf(loc.extendsClause) : loc.headerEnd;
    p.add(
      a.file,
      clause
        ? { start: endOf(clause), end: endOf(clause), text: `, ${typeRef}` }
        : { start: at, end: at, text: ` implements ${typeRef}` },
    );
  }

  const imports = [...ref.imports];
  if (!isAbstract(a)) {
    const unit = indentUnit(p.file(a.file).src);
    const stubs = methodsToImplement(p.model, a, b).map(({ m, owner }) => {
      const params = m.params.map((x) => ({ name: x.name, type: substitute(x.type, owner) }));
      const returns = substitute(m.returns, owner);
      for (const x of [...params.map((y) => y.type), returns]) {
        imports.push(...p.importsFor(a, x, owner));
      }
      const vis = isInterface(owner) ? 'public ' : visWord(m.visibility);
      const header = `${vis}${returns} ${m.name}(${paramList(params)})`;
      return {
        lines: ['@Override', ...methodBlock(header, returns, unit)],
        group: 'method' as const,
      };
    });
    if (stubs.length > 0) p.insertMembers(a, stubs);
  }
  p.addImports(a, imports);
  const word = kind === 'realization' ? 'implements' : 'extends';
  return done(`${a.name} ${word} ${b.name}`, (m) =>
    m.relations.some((r) => r.from === a.fqn && r.to === b.fqn && r.kind === kind)
      ? undefined
      : `No ${kind} from ${a.name} to ${b.name} after the edit`,
  );
}

function hasA(p: Planner, a: TypeModel, b: TypeModel, edit: Op<'add-relation'>, done: Done): Plan {
  if (isInterface(a)) fail(`${a.name} is an interface; interfaces can't hold instance fields`);
  const many = edit.many ?? false;
  let name: string;
  if (edit.name?.trim()) {
    name = checkName(edit.name, 'field');
    if (a.fields.some((f) => f.name === name)) fail(`${a.name} already has a field "${name}"`);
  } else {
    const base = many ? plural(lowerFirst(b.name)) : lowerFirst(b.name);
    const want = isIdentifier(base) ? base : `${base}Ref`;
    name = want;
    for (let i = 2; a.fields.some((f) => f.name === name); i++) name = `${want}${i}`;
  }
  const ref = p.refText(a, b);
  const t = p.withArgs(ref.text, b);
  const elem = many ? `List<${t}>` : t;
  const imports = [...ref.imports, ...(many ? ['java.util.List'] : [])];
  const unit = indentUnit(p.file(a.file).src);
  const loc = p.loc(a);

  if (a.kind === 'record') {
    if (edit.kind !== 'association') {
      fail('Record components are always associations; draw an association, or use a class');
    }
    const last = loc.recordComponents[loc.recordComponents.length - 1];
    const at = last ? endOf(last) : startOf(loc.recordHeader!) + 1;
    p.add(a.file, { start: at, end: at, text: `${last ? ', ' : ''}${elem} ${name}` });
  } else if (edit.kind === 'composition') {
    if (many) {
      imports.push('java.util.ArrayList');
      p.insertMembers(a, [
        { lines: [`private final List<${t}> ${name} = new ArrayList<>();`], group: 'field' },
      ]);
    } else {
      if (isAbstract(b) || b.kind === 'enum') {
        fail(
          `${b.name} is ${describeKind(b)} and can't be created with new; draw an aggregation, or make it many`,
        );
      }
      if (a.fqn === b.fqn) {
        fail(`A ${a.name} that creates a ${a.name} would never stop; draw an aggregation`);
      }
      const ctors = b.methods
        .filter((m) => m.returns === '')
        .sort((x, y) => x.params.length - y.params.length);
      const args = (ctors[0]?.params ?? []).map((x) => defaultValue(x.type)).join(', ');
      const created = b.typeParams.length ? `${ref.text}<>` : ref.text;
      p.insertMembers(a, [
        { lines: [`private final ${t} ${name} = new ${created}(${args});`], group: 'field' },
      ]);
    }
  } else if (edit.kind === 'aggregation') {
    // setX(x) for one; addSpot(spot) for many (the field name, singular).
    const param = !many ? name : singular(name) !== name ? singular(name) : 'item';
    const method = many ? `add${upperFirst(singular(name))}` : `set${upperFirst(name)}`;
    if (a.methods.some((m) => m.name === method && m.params.length === 1)) {
      fail(`${a.name} already has ${method}(…)`);
    }
    if (many) imports.push('java.util.ArrayList');
    const field = many
      ? `private final List<${t}> ${name} = new ArrayList<>();`
      : `private ${t} ${name};`;
    const body = many ? `${name}.add(${param});` : `this.${name} = ${param};`;
    p.insertMembers(a, [
      { lines: [field], group: 'field' },
      {
        lines: methodBlock(`public void ${method}(${t} ${param})`, 'void', unit, [body]),
        group: 'method',
      },
    ]);
  } else {
    p.insertMembers(a, [{ lines: [`private ${elem} ${name};`], group: 'field' }]);
  }
  p.addImports(a, imports);
  const kind = edit.kind;
  return done(`${a.name} ${kind} ${b.name} (${name})`, (m) =>
    m.relations.some(
      (r) => r.from === a.fqn && r.to === b.fqn && r.kind === kind && r.label === name,
    )
      ? undefined
      : `No ${kind} "${name}" from ${a.name} to ${b.name} after the edit`,
  );
}
