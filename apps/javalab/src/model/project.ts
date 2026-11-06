/**
 * Project pass: resolves names across files, fills calls/instantiates, derives relations and adds
 * semantic diagnostics (unknown types, public type vs file name, duplicate types).
 *
 * Relation rules (J05):
 * - `extends` → inheritance (class→class, interface→interface); `implements` → realization.
 * - Field of a board type T → association to T (multiplicity '1'; collections/arrays '0..*';
 *   Optional '0..1'; the label is the field name). A composed collection whose elements are
 *   created and added in a constructor is never empty: '1..*' (J07).
 * - …assigned from a parameter (`this.f = p`, or `f.add(p)` for collections) → aggregation.
 * - …created with `new` inside the owner (initializer, constructor or method) and never returned
 *   from a non-private method → composition. Record components stay associations.
 * - Parameter, return, local and `new` types (and static call targets) → dependency, unless a
 *   stronger relation already links the same pair.
 */
import type { Diagnostic, Relation, TypeModel } from '@/core';
import { findAll, kid, kids, toks, typeText, type CstNode } from './cst';
import { bodyFacts, type FieldRef } from './body';
import type { BodyFact, FileFacts, TypeFact } from './extract';
import { JAVA_LANG } from './java-lang';
import {
  ADD_METHODS,
  elementOf,
  ELEMENT_METHODS,
  isPrimitive,
  parseTypeRef,
  simpleName,
  type TypeRef,
} from './types';

interface Entry {
  fact: TypeFact;
  file: FileFacts;
  /** Output copy: facts are cached between runs and must not be mutated. */
  model: TypeModel;
}

/** A value's static type, with the place its text was written (to resolve names). */
interface Typed {
  ref: TypeRef;
  at: Entry;
}

type Seg =
  | { k: 'this' }
  | { k: 'super' }
  | { k: 'name'; name: string }
  | { k: 'call'; args: CstNode[] }
  | { k: 'new'; type: string; node: CstNode }
  | { k: 'index' }
  | { k: 'mref'; name: string }
  | { k: 'other' };

interface FieldUse {
  new: boolean;
  param: boolean;
  exposed: boolean;
  elemParam: boolean;
  elemNew: boolean;
  /** Elements created with `new` and added in a constructor: the collection is never empty. */
  filledInCtor: boolean;
}

export interface ProjectResult {
  types: TypeModel[];
  relations: Relation[];
  diagnostics: Diagnostic[];
}

export function buildProject(files: readonly FileFacts[]): ProjectResult {
  const diagnostics: Diagnostic[] = [];
  const byFqn = new Map<string, Entry>();
  for (const file of files) {
    for (const fact of file.types) {
      if (byFqn.has(fact.model.fqn)) {
        diagnostics.push({
          file: file.path,
          range: {
            ...fact.model.range,
            endLine: fact.model.range.startLine,
            endColumn: fact.model.range.startColumn,
          },
          severity: 'error',
          message: `duplicate class: ${fact.model.fqn.replace(/\$/g, '.')}`,
          source: 'parser',
        });
        continue;
      }
      byFqn.set(fact.model.fqn, { fact, file, model: structuredClone(fact.model) });
    }
  }
  const pkgs = new Set([...byFqn.values()].map((e) => e.fact.model.pkg));

  // ---------- name resolution ----------
  /** `a.b.Outer.Inner` → `a.b.Outer$Inner` if it names a board type. */
  const qualified = (dotted: string): string | undefined => {
    const parts = dotted.split('.');
    for (let i = parts.length; i >= 1; i--) {
      const top = parts.slice(0, i).join('.');
      if (!byFqn.has(top)) continue;
      const fqn = [top, ...parts.slice(i)].join('$');
      return byFqn.has(fqn) ? fqn : undefined;
    }
    return undefined;
  };

  const resolveName = (name: string, at: Entry): string | undefined => {
    const [head, ...rest] = name.split('.');
    if (!head) return undefined;
    const withRest = (fqn: string | undefined) => {
      if (!fqn) return undefined;
      const full = [fqn, ...rest].join('$');
      return byFqn.has(full) ? full : undefined;
    };
    // Enclosing types and their members.
    for (let t: Entry | undefined = at; t; t = t.fact.outer ? byFqn.get(t.fact.outer) : undefined) {
      if (t.fact.model.name === head) return withRest(t.fact.model.fqn);
      const nested = `${t.fact.model.fqn}$${head}`;
      if (byFqn.has(nested)) return withRest(nested);
    }
    const file = at.file;
    for (const imp of file.imports) {
      if (!imp.wildcard && !imp.static && simpleName(imp.name) === head)
        return withRest(qualified(imp.name));
    }
    const samePkg = file.pkg ? `${file.pkg}.${head}` : head;
    if (byFqn.has(samePkg)) return withRest(samePkg);
    for (const imp of file.imports) {
      if (!imp.wildcard || imp.static) continue;
      const viaPkg = `${imp.name}.${head}`;
      if (byFqn.has(viaPkg)) return withRest(viaPkg);
      const owner = qualified(imp.name);
      if (owner && byFqn.has(`${owner}$${head}`)) return withRest(`${owner}$${head}`);
    }
    if (rest.length) return qualified(name);
    return undefined;
  };

  const resolveRef = (t: Typed | undefined): Entry | undefined => {
    if (!t || t.ref.dims > 0) return undefined;
    const fqn = resolveName(t.ref.name, t.at);
    return fqn ? byFqn.get(fqn) : undefined;
  };

  /** Board types named anywhere in a type (`Map<String, List<Spot>>` → Spot). */
  const boardTypesIn = (ref: TypeRef, at: Entry, out = new Set<string>()): Set<string> => {
    const fqn = resolveName(ref.name, at);
    if (fqn) out.add(fqn);
    for (const a of ref.args) boardTypesIn(a, at, out);
    return out;
  };

  const supers = (e: Entry): Entry[] => {
    const out: Entry[] = [];
    for (const text of [
      ...(e.fact.extendsText ? [e.fact.extendsText] : []),
      ...e.fact.extendsAll,
      ...e.fact.implementsText,
    ]) {
      const ref = parseTypeRef(text);
      const s = ref && resolveRef({ ref, at: e });
      if (s) out.push(s);
    }
    return out;
  };

  const findInHierarchy = <T>(start: Entry, pick: (e: Entry) => T | undefined): T | undefined => {
    const seen = new Set<string>();
    const queue = [start];
    while (queue.length) {
      const e = queue.shift()!;
      if (seen.has(e.fact.model.fqn)) continue;
      seen.add(e.fact.model.fqn);
      const hit = pick(e);
      if (hit !== undefined) return hit;
      queue.push(...supers(e));
    }
    return undefined;
  };

  const fieldOf = (owner: Entry, name: string): Typed | undefined =>
    findInHierarchy(owner, (e) => {
      const f = e.fact.fields.find((x) => x.name === name);
      const ref = f && parseTypeRef(f.type);
      return ref ? { ref, at: e } : undefined;
    });

  const methodOf = (owner: Entry, name: string) =>
    findInHierarchy(owner, (e) => {
      const m = e.fact.model.methods.find((x) => x.name === name && x.returns !== '');
      return m ? { owner: e, method: m } : undefined;
    });

  // ---------- types: supertypes as FQNs ----------
  const types: TypeModel[] = [];
  const relations: Relation[] = [];
  const resolvedOrWritten = (text: string, at: Entry) => {
    const ref = parseTypeRef(text);
    return (ref && resolveName(ref.name, at)) ?? text;
  };
  for (const e of byFqn.values()) {
    const m = e.model;
    const isInterface = m.kind === 'interface';
    if (e.fact.extendsText) m.extends = resolvedOrWritten(e.fact.extendsText, e);
    else delete m.extends;
    // Like Class.getInterfaces(): an interface's superinterfaces are listed in `implements`.
    m.implements = (isInterface ? e.fact.extendsAll : e.fact.implementsText).map((t) =>
      resolvedOrWritten(t, e),
    );
    if (e.fact.permitsText.length)
      m.permits = e.fact.permitsText.map((t) => resolvedOrWritten(t, e));
    else delete m.permits;
    for (const method of m.methods) {
      method.calls = [];
      method.instantiates = [];
    }
    types.push(m);

    const sup = new Set<string>();
    const ext = e.fact.extendsText ? parseTypeRef(e.fact.extendsText) : undefined;
    const extFqn = ext && resolveName(ext.name, e);
    if (extFqn) {
      relations.push({ from: m.fqn, to: extFqn, kind: 'inheritance' });
      sup.add(extFqn);
    }
    for (const text of isInterface ? e.fact.extendsAll : e.fact.implementsText) {
      const ref = parseTypeRef(text);
      const fqn = ref && resolveName(ref.name, e);
      if (!fqn || sup.has(fqn)) continue;
      relations.push({ from: m.fqn, to: fqn, kind: isInterface ? 'inheritance' : 'realization' });
      sup.add(fqn);
    }
  }

  // ---------- bodies ----------
  for (const e of byFqn.values()) {
    const uses = new Map<string, FieldUse>();
    const fieldUse = (name: string) => {
      let u = uses.get(name);
      if (!u) {
        u = {
          new: false,
          param: false,
          exposed: false,
          elemParam: false,
          elemNew: false,
          filledInCtor: false,
        };
        uses.set(name, u);
      }
      return u;
    };
    const ownField = (name: string) =>
      e.fact.fields.some((f) => f.name === name && !f.enumConstant);
    const deps = new Set<string>();
    const addDeps = (text: string, at: Entry = e) => {
      const ref = parseTypeRef(text);
      if (ref) for (const fqn of boardTypesIn(ref, at)) deps.add(fqn);
    };

    for (const f of e.fact.fields) {
      if (!f.initializer) continue;
      const kindOf = classify(f.initializer, new Set());
      if (kindOf === 'new') fieldUse(f.name).new = true;
    }

    for (const body of e.fact.bodies) {
      const method = body.method >= 0 ? e.model.methods[body.method] : undefined;
      if (method) {
        for (const p of body.params) addDeps(p.type);
        if (method.returns) addDeps(method.returns);
      }
      analyseBody(e, body, method, fieldUse, ownField, addDeps, deps);
    }

    // Field relations.
    const linked = new Set(relations.filter((r) => r.from === e.fact.model.fqn).map((r) => r.to));
    for (const f of e.fact.fields) {
      if (f.enumConstant) continue;
      const ref = parseTypeRef(f.type);
      if (!ref) continue;
      for (const { fqn, many, optional } of fieldTargets(ref, e)) {
        const u = uses.get(f.name);
        const kind: Relation['kind'] = f.recordComponent
          ? 'association'
          : u && (u.param || u.elemParam)
            ? 'aggregation'
            : u && (u.new || u.elemNew) && !u.exposed
              ? 'composition'
              : 'association';
        relations.push({
          from: e.fact.model.fqn,
          to: fqn,
          kind,
          label: f.name,
          multiplicity: {
            to: many
              ? kind === 'composition' && u?.filledInCtor
                ? '1..*'
                : '0..*'
              : optional
                ? '0..1'
                : '1',
          },
        });
        linked.add(fqn);
      }
    }
    for (const fqn of deps) {
      if (fqn === e.fact.model.fqn || linked.has(fqn)) continue;
      relations.push({ from: e.fact.model.fqn, to: fqn, kind: 'dependency' });
    }
  }

  function fieldTargets(ref: TypeRef, at: Entry) {
    const out: { fqn: string; many: boolean; optional: boolean }[] = [];
    const visit = (t: TypeRef, many: boolean, optional: boolean) => {
      const el = elementOf(t);
      if (el) return visit(el.element, many || el.many, optional || !el.many);
      const fqn = t.dims === 0 ? resolveName(t.name, at) : undefined;
      if (fqn) {
        out.push({ fqn, many, optional });
        return;
      }
      for (const a of t.args) visit(a, many, optional);
    };
    visit(ref, false, false);
    return out;
  }

  // ---------- expression helpers ----------
  /** The single primary of an expression with no operators (`x`, `this.f`, `new T()`), if any. */
  function solePrimary(expr: CstNode | undefined): CstNode | undefined {
    let n = expr;
    if (n?.name === 'variableInitializer') n = kid(n, 'expression');
    const cond = kid(n, 'conditionalExpression');
    if (!cond || Object.keys(cond.children).length !== 1) return undefined;
    const bin = kid(cond, 'binaryExpression');
    if (!bin || Object.keys(bin.children).length !== 1) return undefined;
    const un = kids(bin, 'unaryExpression');
    if (un.length !== 1 || Object.keys(un[0]!.children).length !== 1) return undefined;
    return kid(un[0], 'primary');
  }

  function segments(primary: CstNode): Seg[] {
    const out: Seg[] = [];
    const prefix = kid(primary, 'primaryPrefix');
    if (prefix) {
      if (toks(prefix, 'This').length) out.push({ k: 'this' });
      const ref = kid(prefix, 'fqnOrRefType');
      if (ref) {
        for (const part of [
          ...kids(ref, 'fqnOrRefTypePartFirst'),
          ...kids(ref, 'fqnOrRefTypePartRest'),
        ]) {
          const common = kid(part, 'fqnOrRefTypePartCommon');
          if (toks(common, 'Super').length) out.push({ k: 'super' });
          else {
            const id = toks(common, 'Identifier')[0];
            out.push(id ? { k: 'name', name: id.image } : { k: 'other' });
          }
        }
      }
      const ne = kid(kid(prefix, 'newExpression'), 'unqualifiedClassInstanceCreationExpression');
      if (ne) {
        const t = kid(ne, 'classOrInterfaceTypeToInstantiate')!;
        out.push({
          k: 'new',
          type: toks(t, 'Identifier')
            .map((x) => x.image)
            .join('.'),
          node: ne,
        });
      }
      if (out.length === 0) out.push({ k: 'other' });
    }
    for (const s of kids(primary, 'primarySuffix')) {
      const inv = kid(s, 'methodInvocationSuffix');
      if (inv) {
        out.push({ k: 'call', args: kids(kid(inv, 'argumentList'), 'expression') });
        continue;
      }
      const mref = kid(s, 'methodReferenceSuffix');
      if (mref) {
        out.push({ k: 'mref', name: toks(mref, 'Identifier')[0]?.image ?? 'new' });
        continue;
      }
      if (kid(s, 'arrayAccessSuffix')) {
        out.push({ k: 'index' });
        continue;
      }
      const id = toks(s, 'Identifier')[0];
      out.push(id ? { k: 'name', name: id.image } : { k: 'other' });
    }
    return out;
  }

  /** What an initializer/assignment right-hand side is: `new …`, a parameter, or something else. */
  function classify(
    expr: CstNode | undefined,
    params: ReadonlySet<string>,
  ): 'new' | 'param' | 'other' {
    const p = solePrimary(expr);
    if (!p) return 'other';
    const segs = segments(p);
    if (segs.length === 1 && segs[0]!.k === 'new') return 'new';
    if (segs.length === 1 && segs[0]!.k === 'name' && params.has(segs[0]!.name)) return 'param';
    return 'other';
  }

  /** `f` or `this.f` naming an own field (not shadowed by a local), else undefined. */
  function fieldNamed(
    segs: Seg[],
    locals: ReadonlyMap<string, unknown>,
    ownField: (n: string) => boolean,
  ) {
    const [a, b] = segs;
    if (segs.length === 1 && a?.k === 'name' && !locals.has(a.name) && ownField(a.name))
      return a.name;
    if (segs.length === 2 && a?.k === 'this' && b?.k === 'name' && ownField(b.name)) return b.name;
    return undefined;
  }

  function analyseBody(
    e: Entry,
    body: BodyFact,
    method: TypeModel['methods'][number] | undefined,
    fieldUse: (name: string) => FieldUse,
    ownField: (name: string) => boolean,
    addDeps: (text: string, at?: Entry) => void,
    deps: Set<string>,
  ) {
    if (!body.body) return;
    const src = e.file.src;
    const params = new Set(body.params.map((p) => p.name));
    const locals = new Map<string, Typed | undefined>();
    for (const p of body.params) {
      const ref = parseTypeRef(p.type);
      locals.set(p.name, ref ? { ref, at: e } : undefined);
    }
    const calls: string[] = [];
    const instantiates: string[] = [];
    const call = (s: string) => {
      if (!calls.includes(s)) calls.push(s);
    };

    // Locals (block structure is ignored: names are unique enough for a best-effort model).
    for (const decl of findAll(body.body, 'localVariableDeclaration')) {
      const typeNode = kid(kid(decl, 'localVariableType'), 'unannType');
      const text = typeNode ? typeText(src, typeNode) : 'var';
      for (const d of kids(kid(decl, 'variableDeclaratorList'), 'variableDeclarator')) {
        const name = toks(kid(d, 'variableDeclaratorId'), 'Identifier')[0]?.image;
        if (!name) continue;
        if (text === 'var') {
          const p = solePrimary(kid(d, 'variableInitializer'));
          const segs = p ? segments(p) : [];
          const only = segs[0];
          const ref = segs.length === 1 && only?.k === 'new' ? parseTypeRef(only.type) : undefined;
          locals.set(name, ref ? { ref, at: e } : undefined);
        } else {
          const ref = parseTypeRef(text);
          locals.set(name, ref ? { ref, at: e } : undefined);
          addDeps(text);
        }
      }
    }
    for (const c of findAll(body.body, 'catchFormalParameter')) {
      const name = toks(kid(c, 'variableDeclaratorId'), 'Identifier')[0]?.image;
      const types = kid(c, 'catchType');
      const first = kid(types, 'unannClassType');
      if (types)
        for (const t of [...kids(types, 'unannClassType'), ...kids(types, 'classType')])
          addDeps(typeText(src, t));
      const ref = first ? parseTypeRef(typeText(src, first)) : undefined;
      if (name) locals.set(name, ref ? { ref, at: e } : undefined);
    }
    for (const lam of findAll(body.body, 'lambdaParameters')) {
      for (const id of findAll(lam, 'variableDeclaratorId')) {
        const name = toks(id, 'Identifier')[0]?.image;
        if (name && !locals.has(name)) locals.set(name, undefined);
      }
      for (const t of toks(kid(lam, 'lambdaParametersWithBraces') ?? lam, 'Identifier')) {
        if (!locals.has(t.image)) locals.set(t.image, undefined);
      }
      for (const list of findAll(lam, 'conciseLambdaParameterList')) {
        for (const t of toks(list, 'Identifier'))
          if (!locals.has(t.image)) locals.set(t.image, undefined);
        for (const c of findAll(list, 'conciseLambdaParameter')) {
          for (const t of toks(c, 'Identifier'))
            if (!locals.has(t.image)) locals.set(t.image, undefined);
        }
      }
    }

    const self: Typed = { ref: { name: e.fact.model.name, args: [], dims: 0 }, at: e };
    const superTyped = (): Typed | undefined => {
      const text = e.fact.extendsText;
      const ref = text ? parseTypeRef(text) : undefined;
      return ref ? { ref, at: e } : undefined;
    };

    type State =
      | { s: 'none' }
      | { s: 'value'; t: Typed | undefined; text?: string; field?: string }
      | { s: 'type'; fqn?: string; name: string }
      | { s: 'pkg'; name: string };

    const describe = (st: State, name: string): string => {
      if (st.s === 'none') {
        // Implicit receiver: own/inherited method, else an enclosing type's.
        for (
          let t: Entry | undefined = e;
          t;
          t = t.fact.outer ? byFqn.get(t.fact.outer) : undefined
        ) {
          const hit = methodOf(t, name);
          if (hit) return `${hit.owner.fact.model.fqn}.${name}`;
        }
        return `${e.fact.model.fqn}.${name}`;
      }
      if (st.s === 'type') return `${st.fqn ?? st.name}.${name}`;
      if (st.s === 'pkg') return `${st.name}.${name}`;
      const owner = resolveRef(st.t);
      if (owner)
        return `${methodOf(owner, name)?.owner.fact.model.fqn ?? owner.fact.model.fqn}.${name}`;
      if (st.t) return `${simpleName(st.t.ref.name)}.${name}`;
      return st.text ? `${st.text}.${name}` : name;
    };

    const returnType = (st: State, name: string): Typed | undefined => {
      let owner: Entry | undefined;
      if (st.s === 'none') owner = e;
      else if (st.s === 'type') owner = st.fqn ? byFqn.get(st.fqn) : undefined;
      else if (st.s === 'value') owner = resolveRef(st.t);
      if (owner) {
        const hit = methodOf(owner, name);
        const ref = hit && parseTypeRef(hit.method.returns);
        return ref && !isPrimitive(ref.name) ? { ref, at: hit.owner } : undefined;
      }
      if (st.s === 'value' && st.t && ELEMENT_METHODS.has(name)) {
        const el = elementOf(st.t.ref);
        return el ? { ref: el.element, at: st.t.at } : undefined;
      }
      return undefined;
    };

    const ownerOfField = (st: State, name: string): Typed | undefined => {
      if (st.s === 'value') {
        const owner = resolveRef(st.t);
        return owner ? fieldOf(owner, name) : undefined;
      }
      if (st.s === 'type' && st.fqn) {
        const owner = byFqn.get(st.fqn);
        return owner ? fieldOf(owner, name) : undefined;
      }
      return undefined;
    };

    for (const primary of findAll(body.body, 'primary')) {
      const segs = segments(primary);
      let st = { s: 'none' } as State;
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i]!;
        if (seg.k === 'this') {
          st = { s: 'value', t: self, text: 'this' };
        } else if (seg.k === 'super') {
          st = { s: 'value', t: superTyped(), text: 'super' };
        } else if (seg.k === 'new') {
          const ref = parseTypeRef(seg.type);
          const fqn = ref ? resolveName(ref.name, e) : undefined;
          const shown = fqn ?? seg.type;
          if (!instantiates.includes(shown)) instantiates.push(shown);
          if (fqn) deps.add(fqn);
          st = { s: 'value', t: ref ? { ref, at: e } : undefined };
        } else if (seg.k === 'name') {
          const next = segs[i + 1];
          if (next?.k === 'call') {
            call(describe(st, seg.name));
            if (st.s === 'type' && st.fqn) deps.add(st.fqn);
            // collection.add(x): the field gets its elements from x
            if (st.s === 'value' && st.field && ADD_METHODS.has(seg.name)) {
              for (const arg of next.args) {
                const k = classify(arg, params);
                if (k === 'param') fieldUse(st.field).elemParam = true;
                if (k === 'new') {
                  fieldUse(st.field).elemNew = true;
                  if (method?.returns === '') fieldUse(st.field).filledInCtor = true;
                }
              }
            }
            st = { s: 'value', t: returnType(st, seg.name) };
            i++;
            continue;
          }
          if (st.s === 'none') {
            if (locals.has(seg.name)) st = { s: 'value', t: locals.get(seg.name), text: seg.name };
            else {
              const f = fieldOf(e, seg.name) ?? outerField(e, seg.name);
              if (f) {
                st = {
                  s: 'value',
                  t: f,
                  text: seg.name,
                  ...(ownField(seg.name) ? { field: seg.name } : {}),
                };
              } else if (/^[A-Z]/.test(seg.name)) {
                const fqn = resolveName(seg.name, e);
                st = fqn ? { s: 'type', fqn, name: seg.name } : { s: 'type', name: seg.name };
              } else st = { s: 'pkg', name: seg.name };
            }
          } else if (st.s === 'pkg') {
            const dotted: string = `${st.name}.${seg.name}`;
            const fqn = qualified(dotted);
            st = fqn
              ? { s: 'type', fqn, name: dotted }
              : /^[A-Z]/.test(seg.name)
                ? { s: 'type', name: seg.name }
                : { s: 'pkg', name: dotted };
          } else if (st.s === 'type') {
            const nested: string | undefined =
              st.fqn && byFqn.has(`${st.fqn}$${seg.name}`) ? `${st.fqn}$${seg.name}` : undefined;
            st = nested
              ? { s: 'type', fqn: nested, name: seg.name }
              : { s: 'value', t: ownerOfField(st, seg.name), text: `${st.name}.${seg.name}` };
          } else {
            const isOwn: boolean = st.text === 'this' && ownField(seg.name);
            const prevText: string | undefined = st.text;
            st = {
              s: 'value',
              t: ownerOfField(st, seg.name),
              ...(prevText ? { text: `${prevText}.${seg.name}` } : {}),
              ...(isOwn ? { field: seg.name } : {}),
            };
          }
        } else if (seg.k === 'mref') {
          call(
            describe(
              st,
              seg.name === 'new' && st.s === 'type'
                ? (st.name.split('.').pop() ?? 'new')
                : seg.name,
            ),
          );
          st = { s: 'value', t: undefined };
        } else if (seg.k === 'index') {
          const t: Typed | undefined = st.s === 'value' ? st.t : undefined;
          st = {
            s: 'value',
            t:
              t && t.ref.dims > 0
                ? { ref: { ...t.ref, dims: t.ref.dims - 1 }, at: t.at }
                : undefined,
          };
        } else {
          st = { s: 'value', t: undefined };
        }
      }
    }

    // Assignments: this.f = p / f = new T()
    for (const bin of findAll(body.body, 'binaryExpression')) {
      if (!toks(bin, 'AssignmentOperator').some((t) => t.image === '=')) continue;
      const lhs = kid(kids(bin, 'unaryExpression')[0], 'primary');
      if (!lhs) continue;
      const field = fieldNamed(segments(lhs), locals, ownField);
      if (!field) continue;
      const k = classify(kid(bin, 'expression'), params);
      if (k === 'new') fieldUse(field).new = true;
      if (k === 'param') fieldUse(field).param = true;
    }
    // Exposure: a visible method returning the field itself.
    if (body.exported) {
      for (const ret of findAll(body.body, 'returnStatement')) {
        const p = solePrimary(kid(ret, 'expression'));
        const field = p && fieldNamed(segments(p), locals, ownField);
        if (field) fieldUse(field).exposed = true;
      }
    }

    if (method) {
      method.calls = calls;
      method.instantiates = instantiates;
      // J14: body facts for the review rules
      const fieldOf = (primary: CstNode): FieldRef | undefined => {
        const segs = segments(primary);
        let at = -1;
        let field: string | undefined;
        const [a, b] = segs;
        if (a?.k === 'name' && !locals.has(a.name) && ownField(a.name)) {
          at = 0;
          field = a.name;
        } else if (a?.k === 'this' && b?.k === 'name' && ownField(b.name)) {
          at = 1;
          field = b.name;
        } else if (
          a?.k === 'name' &&
          a.name === e.fact.model.name &&
          b?.k === 'name' &&
          ownField(b.name) &&
          segs[2]?.k !== 'call'
        ) {
          at = 1;
          field = b.name;
        }
        if (field === undefined) return undefined;
        const next = segs[at + 1];
        const after = segs[at + 2];
        return {
          field,
          rest: segs.length - at - 1,
          ...(next?.k === 'name' && after?.k === 'call' ? { call: next.name } : {}),
        };
      };
      method.body = bodyFacts({ src, fieldOf, solePrimary }, body.body, body.synchronized ?? false);
    }
  }

  /** Fields of enclosing types are visible inside nested (inner) classes. */
  function outerField(e: Entry, name: string): Typed | undefined {
    for (
      let t = e.fact.outer ? byFqn.get(e.fact.outer) : undefined;
      t;
      t = t.fact.outer ? byFqn.get(t.fact.outer) : undefined
    ) {
      const f = fieldOf(t, name);
      if (f) return f;
    }
    return undefined;
  }

  diagnostics.push(...semanticDiagnostics(files, byFqn, pkgs));
  return { types, relations, diagnostics };
}

function semanticDiagnostics(
  files: readonly FileFacts[],
  byFqn: ReadonlyMap<string, Entry>,
  pkgs: ReadonlySet<string>,
): Diagnostic[] {
  const out: Diagnostic[] = [];
  const boardNames = new Set([...byFqn.values()].map((e) => e.fact.model.name));
  for (const file of files) {
    const base = file.path.slice(file.path.lastIndexOf('/') + 1).replace(/\.java$/, '');
    const pub = file.publicTopLevel;
    if (pub && pub.name !== base) {
      out.push({
        file: file.path,
        range: pub.range,
        severity: 'error',
        message: `class ${pub.name} is public, should be declared in a file named ${pub.name}.java`,
        source: 'parser',
      });
    }
    // A wildcard import of something not on the board could bring in any name.
    const opaque = file.imports.some(
      (i) =>
        i.wildcard && !i.static && !pkgs.has(i.name) && !byFqn.has(i.name.split('.').join('.')),
    );
    if (opaque) continue;
    const imported = new Set(
      file.imports.filter((i) => !i.wildcard && !i.static).map((i) => simpleName(i.name)),
    );
    for (const ref of file.typeRefs) {
      if (boardNames.has(ref.name) || imported.has(ref.name) || JAVA_LANG.has(ref.name)) continue;
      if (ref.typeParams.has(ref.name)) continue;
      out.push({
        file: file.path,
        range: ref.range,
        severity: 'error',
        message: `cannot find symbol: class ${ref.name}`,
        source: 'parser',
      });
    }
  }
  return out;
}
