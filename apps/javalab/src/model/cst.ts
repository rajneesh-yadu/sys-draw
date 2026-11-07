/**
 * Small helpers over java-parser's concrete syntax tree (Chevrotain CST). Nodes have `name`,
 * `children` (arrays keyed by rule or token name) and `location`; tokens have `image` and offsets.
 */
import type { CstElement, CstNode, IToken } from 'java-parser';
import type { Range } from '@/core';

export type { CstNode, IToken };

export function isToken(e: CstElement): e is IToken {
  return (e as IToken).image !== undefined;
}

/** Child nodes of `node` under rule `name` (empty if none). */
export function kids(node: CstNode | undefined, name: string): CstNode[] {
  if (!node) return [];
  const list = node.children[name];
  return list ? (list.filter((e) => !isToken(e)) as CstNode[]) : [];
}

export function kid(node: CstNode | undefined, name: string): CstNode | undefined {
  return kids(node, name)[0];
}

/** Child tokens of `node` under token type `name` (e.g. 'Identifier'). */
export function toks(node: CstNode | undefined, name: string): IToken[] {
  if (!node) return [];
  const list = node.children[name];
  return list ? (list.filter(isToken) as IToken[]) : [];
}

/** Every direct child (nodes and tokens) in source order. */
export function ordered(node: CstNode): CstElement[] {
  const all: CstElement[] = [];
  for (const list of Object.values(node.children)) if (list) all.push(...list);
  return all.sort((a, b) => startOffset(a) - startOffset(b));
}

export function startOffset(e: CstElement): number {
  return isToken(e) ? e.startOffset : (e.location?.startOffset ?? 0);
}

/** All tokens under `node` in source order. */
export function tokensIn(node: CstNode): IToken[] {
  const out: IToken[] = [];
  const walk = (n: CstNode) => {
    for (const list of Object.values(n.children)) {
      if (!list) continue;
      for (const e of list) {
        if (isToken(e)) out.push(e);
        else walk(e);
      }
    }
  };
  walk(node);
  return out.sort((a, b) => a.startOffset - b.startOffset);
}

/** Token images under `node`, in order. */
export function images(node: CstNode): string[] {
  return tokensIn(node).map((t) => t.image);
}

/**
 * Visits every node named `name` below `node` (not `node` itself). `skip` names subtrees not to
 * enter (e.g. nested type declarations inside a method body).
 */
export function findAll(
  node: CstNode | undefined,
  name: string,
  out: CstNode[] = [],
  skip: ReadonlySet<string> = NO_SKIP,
): CstNode[] {
  if (!node) return out;
  if (skip === NO_SKIP) {
    const found = descendantsByName(node).get(name);
    if (found) for (const n of found) out.push(n);
    return out;
  }
  for (const list of Object.values(node.children)) {
    if (!list) continue;
    for (const e of list) {
      if (isToken(e)) continue;
      if (e.name === name) out.push(e);
      if (!skip.has(e.name)) findAll(e, name, out, skip);
    }
  }
  return out;
}
const NO_SKIP: ReadonlySet<string> = new Set();

/**
 * Every node below `node` grouped by name, in the order findAll visits them, built in one walk
 * and kept while the CST lives (J21 perf pass). The project pass asks the same method body for a
 * dozen node kinds on every keystroke; CSTs of unchanged files are reused, so after the first
 * pass those lookups cost nothing. CSTs are never mutated after parsing.
 */
const INDEX = new WeakMap<CstNode, Map<string, CstNode[]>>();
function descendantsByName(node: CstNode): Map<string, CstNode[]> {
  let index = INDEX.get(node);
  if (index) return index;
  const built = new Map<string, CstNode[]>();
  const walk = (n: CstNode) => {
    for (const list of Object.values(n.children)) {
      if (!list) continue;
      for (const e of list) {
        if (isToken(e)) continue;
        const bucket = built.get(e.name);
        if (bucket) bucket.push(e);
        else built.set(e.name, [e]);
        walk(e);
      }
    }
  };
  walk(node);
  index = built;
  INDEX.set(node, index);
  return index;
}

/** Several names at once, in tree order. */
export function findAllOf(
  node: CstNode | undefined,
  names: ReadonlySet<string>,
  out: CstNode[] = [],
): CstNode[] {
  if (!node) return out;
  for (const list of Object.values(node.children)) {
    if (!list) continue;
    for (const e of list) {
      if (isToken(e)) continue;
      if (names.has(e.name)) out.push(e);
      findAllOf(e, names, out);
    }
  }
  return out;
}

/** 1-based, end-inclusive range of a node (Chevrotain locations already are). */
export function rangeOf(node: CstNode): Range {
  const l = node.location;
  return {
    startLine: l.startLine,
    startColumn: l.startColumn ?? 1,
    endLine: l.endLine ?? l.startLine,
    endColumn: l.endColumn ?? l.startColumn ?? 1,
  };
}

export function rangeOfToken(t: IToken): Range {
  return {
    startLine: t.startLine ?? 1,
    startColumn: t.startColumn ?? 1,
    endLine: t.endLine ?? t.startLine ?? 1,
    endColumn: t.endColumn ?? t.startColumn ?? 1,
  };
}

/** Source text of a node with whitespace normalised: `Map< String ,Spot >` → `Map<String, Spot>`. */
export function typeText(src: string, node: CstNode): string {
  const l = node.location;
  return normalizeType(src.slice(l.startOffset, (l.endOffset ?? l.startOffset) + 1));
}

export function normalizeType(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*([<>[\].?&])\s*/g, '$1')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\?(extends|super)\s*/g, '? $1 ')
    .replace(/&/g, ' & ')
    .trim();
}
