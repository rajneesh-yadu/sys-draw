/**
 * Body facts for the design-review rules (J14): what a method or constructor body does, as plain
 * data on `MethodModel.body`. Pure, best effort, syntax only: field references come from the
 * project pass (which knows locals and the type's fields) through `ctx.fieldOf`.
 */
import type { BodyModel } from '@/core';
import { findAll, kid, kids, rangeOf, toks, type CstNode } from './cst';

/** A primary that starts with an own field: `f`, `this.f`, `Owner.f` (+ what follows). */
export interface FieldRef {
  field: string;
  /** Segments after the field (0 = the field itself). */
  rest: number;
  /** Name right after the field when it is a method call: `f.add(x)` → 'add'. */
  call?: string;
}

export interface BodyCtx {
  src: string;
  fieldOf(primary: CstNode): FieldRef | undefined;
  /** The single primary of an operator-free expression, if any. */
  solePrimary(expr: CstNode | undefined): CstNode | undefined;
}

/** Calls that change a collection, map, builder or array-like field in place. */
const MUTATORS = new Set([
  'add',
  'addAll',
  'addFirst',
  'addLast',
  'put',
  'putAll',
  'putIfAbsent',
  'remove',
  'removeAll',
  'removeIf',
  'retainAll',
  'clear',
  'set',
  'offer',
  'offerFirst',
  'offerLast',
  'push',
  'pop',
  'poll',
  'pollFirst',
  'pollLast',
  'compute',
  'computeIfAbsent',
  'computeIfPresent',
  'merge',
  'replace',
  'replaceAll',
  'sort',
  'append',
  'incrementAndGet',
  'getAndIncrement',
  'decrementAndGet',
  'addAndGet',
  'getAndSet',
]);

const TRIVIAL =
  /^(return( (null|true|false|-?\d[\w.]*|'[^']*'|"[^"]*"|List\.of\(\)|Set\.of\(\)|Map\.of\(\)|Collections\.empty\w*\(\)|Optional\.empty\(\)))?;|throw .*;)$/;

/** Source text of a node, comments dropped and whitespace collapsed. */
export function textOf(src: string, node: CstNode): string {
  const l = node.location;
  return src
    .slice(l.startOffset, (l.endOffset ?? l.startOffset) + 1)
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*([.()[\]])\s*/g, '$1')
    .trim();
}

const push = (list: string[], v: string) => {
  if (!list.includes(v)) list.push(v);
};

/** Top-level statements of a method `block` or a `constructorBody`. */
function topStatements(body: CstNode): CstNode[] {
  return kids(kid(body, 'blockStatements'), 'blockStatement');
}

function primaryOf(unary: CstNode | undefined): CstNode | undefined {
  return kid(unary, 'primary');
}

/** Own fields written anywhere under `node`. */
function writesIn(ctx: BodyCtx, node: CstNode | undefined, out: string[] = []): string[] {
  for (const bin of findAll(node, 'binaryExpression')) {
    if (toks(bin, 'AssignmentOperator').length === 0) continue;
    const p = primaryOf(kids(bin, 'unaryExpression')[0]);
    const ref = p && ctx.fieldOf(p);
    if (ref && ref.rest === 0) push(out, ref.field);
  }
  for (const un of findAll(node, 'unaryExpression')) {
    const ops = [...toks(un, 'UnaryPrefixOperator'), ...toks(un, 'UnarySuffixOperator')];
    if (!ops.some((o) => o.image === '++' || o.image === '--')) continue;
    const p = primaryOf(un);
    const ref = p && ctx.fieldOf(p);
    if (ref && ref.rest === 0) push(out, ref.field);
  }
  for (const p of findAll(node, 'primary')) {
    const ref = ctx.fieldOf(p);
    if (ref?.call && MUTATORS.has(ref.call)) push(out, ref.field);
  }
  return out;
}

/** `x instanceof T` → { subject, test }; `x == K`, `x.equals(K)`, `K.equals(x)` likewise. */
function typeTest(
  ctx: BodyCtx,
  cond: CstNode | undefined,
): { subject: string; kind: 'instanceof' | 'equals'; test: string } | undefined {
  const bin = kid(kid(cond, 'conditionalExpression'), 'binaryExpression');
  if (!bin) return undefined;
  const unaries = kids(bin, 'unaryExpression');
  if (toks(bin, 'Instanceof').length > 0 && unaries[0]) {
    const target =
      kid(kid(kid(bin, 'pattern'), 'typePattern'), 'localVariableDeclaration') ??
      kid(bin, 'referenceType') ??
      kid(bin, 'pattern');
    const typeNode =
      target?.name === 'localVariableDeclaration' ? kid(target, 'localVariableType') : target;
    if (!typeNode) return undefined;
    return {
      subject: textOf(ctx.src, unaries[0]),
      kind: 'instanceof',
      test: textOf(ctx.src, typeNode),
    };
  }
  const isConst = (t: string) =>
    /^"[^"]*"$/.test(t) ||
    /^([A-Z][\w$]*\.)*[A-Z][A-Z0-9_]*$/.test(t) ||
    /\.[A-Z][A-Z0-9_]*$/.test(t);
  const ops = toks(bin, 'BinaryOperator').map((t) => t.image);
  if (ops.length === 1 && ops[0] === '==' && unaries.length === 2) {
    const [a, b] = unaries.map((u) => textOf(ctx.src, u)) as [string, string];
    if (isConst(b) && !isConst(a)) return { subject: a, kind: 'equals', test: b };
    if (isConst(a) && !isConst(b)) return { subject: b, kind: 'equals', test: a };
    return undefined;
  }
  if (ops.length === 0 && unaries.length === 1) {
    const m = /^(.+)\.equals(?:IgnoreCase)?\((.+)\)$/.exec(textOf(ctx.src, unaries[0]!));
    if (!m) return undefined;
    const [, a, b] = m as unknown as [string, string, string];
    if (isConst(b) && !isConst(a)) return { subject: a, kind: 'equals', test: b };
    if (isConst(a) && !isConst(b)) return { subject: b, kind: 'equals', test: a };
  }
  return undefined;
}

/** The `else if` of an if statement, if its else branch is directly another if. */
function elseIf(ifNode: CstNode): CstNode | undefined {
  const branches = kids(ifNode, 'statement');
  if (branches.length < 2) return undefined;
  return kid(branches[1], 'ifStatement');
}

export function bodyFacts(ctx: BodyCtx, body: CstNode, isSynchronized: boolean): BodyModel {
  const { src } = ctx;
  const statements = topStatements(body);
  const only = statements.length === 1 ? textOf(src, statements[0]!) : undefined;

  const uses: string[] = [];
  for (const p of findAll(body, 'primary')) {
    const ref = ctx.fieldOf(p);
    if (ref) push(uses, ref.field);
  }
  const writes = writesIn(ctx, body);

  const returnsFields: string[] = [];
  for (const ret of findAll(body, 'returnStatement')) {
    const p = ctx.solePrimary(kid(ret, 'expression'));
    const ref = p && ctx.fieldOf(p);
    if (ref && ref.rest === 0) push(returnsFields, ref.field);
  }

  const lazyInit: string[] = [];
  const ifs = findAll(body, 'ifStatement');
  for (const ifNode of ifs) {
    const cond = kid(ifNode, 'expression');
    if (!cond || !/[=!]= ?null\b|\bnull ?==/.test(textOf(src, cond))) continue;
    if (!/==/.test(textOf(src, cond))) continue;
    const tested = new Set<string>();
    for (const p of findAll(cond, 'primary')) {
      const ref = ctx.fieldOf(p);
      if (ref && ref.rest === 0) tested.add(ref.field);
    }
    for (const f of writesIn(ctx, kids(ifNode, 'statement')[0])) {
      if (tested.has(f)) push(lazyInit, f);
    }
  }

  const switches: BodyModel['switches'] = [];
  for (const sw of findAll(body, 'switchStatement')) {
    const sel = kid(sw, 'expression');
    const block = kid(sw, 'switchBlock');
    const labels: string[] = [];
    const patterns: string[] = [];
    const labelNodes = [
      ...kids(block, 'switchBlockStatementGroup').flatMap((g) => kids(g, 'switchLabel')),
      ...kids(block, 'switchRule').flatMap((r) => kids(r, 'switchLabel')),
    ];
    for (const label of labelNodes) {
      for (const c of kids(label, 'caseConstant')) labels.push(textOf(src, c));
      for (const cp of kids(label, 'casePattern')) {
        const type = findAll(cp, 'localVariableType')[0] ?? findAll(cp, 'referenceType')[0] ?? cp;
        patterns.push(textOf(src, type));
      }
    }
    switches.push({
      selector: sel ? textOf(src, sel) : '',
      labels,
      patterns,
      range: rangeOf(sw),
    });
  }

  const typeTests: BodyModel['typeTests'] = [];
  const nested = new Set<CstNode>();
  for (const ifNode of ifs) {
    const next = elseIf(ifNode);
    if (next) nested.add(next);
  }
  for (const ifNode of ifs) {
    if (nested.has(ifNode)) continue;
    const chain: { subject: string; kind: 'instanceof' | 'equals'; test: string }[] = [];
    for (let n: CstNode | undefined = ifNode; n; n = elseIf(n)) {
      const t = typeTest(ctx, kid(n, 'expression'));
      if (t) chain.push(t);
    }
    // the most common subject/kind of the chain
    const groups = new Map<string, typeof chain>();
    for (const t of chain) {
      const key = `${t.kind}\u0000${t.subject}`;
      groups.set(key, [...(groups.get(key) ?? []), t]);
    }
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      typeTests.push({
        subject: g[0]!.subject,
        kind: g[0]!.kind,
        tests: g.map((t) => t.test),
        range: rangeOf(ifNode),
      });
    }
  }

  const catches: BodyModel['catches'] = [];
  for (const cc of findAll(body, 'catchClause')) {
    const type = kid(kid(cc, 'catchFormalParameter'), 'catchType');
    const block = kid(cc, 'block');
    catches.push({
      types: [...kids(type, 'unannClassType'), ...kids(type, 'classType')].map((t) =>
        textOf(src, t),
      ),
      empty: kids(kid(block, 'blockStatements'), 'blockStatement').length === 0,
      rethrows: findAll(block, 'throwStatement').length > 0,
      range: rangeOf(cc),
    });
  }

  return {
    statements: statements.length,
    trivial: statements.length === 0 || (only !== undefined && TRIVIAL.test(only)),
    throwsUnsupported: findAll(body, 'throwStatement').some((t) =>
      /new (java\.lang\.)?UnsupportedOperationException\b/.test(textOf(src, t)),
    ),
    synchronized: isSynchronized,
    lockBlocks: findAll(body, 'synchronizedStatement').length,
    uses,
    writes,
    returnsFields,
    lazyInit,
    switches,
    typeTests,
    catches,
  };
}
