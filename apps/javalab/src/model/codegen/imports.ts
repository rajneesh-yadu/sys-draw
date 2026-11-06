/** Adds missing `import` lines (sorted in among the existing ones). */
import { images, kid, kids, type CstNode } from '../cst';
import { endOf, startOf } from './locate';
import { lineEnd, lineStart, type TextEdit } from './text';

interface ImportLine {
  name: string;
  wildcard: boolean;
  isStatic: boolean;
  start: number;
  end: number;
}

function importsOf(cst: CstNode): {
  pkg: string;
  pkgEnd: number | undefined;
  imports: ImportLine[];
} {
  const unit = kid(cst, 'ordinaryCompilationUnit');
  const pkgDecl = kid(unit, 'packageDeclaration');
  const imports = kids(unit, 'importDeclaration').map((n) => {
    const words = images(n);
    return {
      name: words
        .filter((w) => !['import', 'static', ';', '*'].includes(w))
        .join('')
        .replace(/\.$/, ''),
      wildcard: words.includes('*'),
      isStatic: words[1] === 'static',
      start: startOf(n),
      end: endOf(n),
    };
  });
  const pkg = pkgDecl
    ? images(pkgDecl)
        .filter((w) => w !== 'package' && w !== ';')
        .join('')
    : '';
  return { pkg, pkgEnd: pkgDecl ? endOf(pkgDecl) : undefined, imports };
}

const packageOf = (qualified: string) =>
  qualified.slice(0, Math.max(0, qualified.lastIndexOf('.')));

/** Whether `qualified` (e.g. `java.util.List`) is usable by its simple name in this file already. */
export function isImported(cst: CstNode, qualified: string): boolean {
  const { pkg, imports } = importsOf(cst);
  const p = packageOf(qualified);
  if (p === pkg || p === 'java.lang') return true;
  return imports.some((i) => !i.isStatic && (i.wildcard ? i.name === p : i.name === qualified));
}

/** A simple name imported from somewhere else (so `qualified` would clash with it). */
export function clashes(cst: CstNode, qualified: string): boolean {
  const simple = qualified.slice(qualified.lastIndexOf('.') + 1);
  return importsOf(cst).imports.some(
    (i) => !i.isStatic && !i.wildcard && i.name !== qualified && i.name.endsWith(`.${simple}`),
  );
}

/** Edits that add `import x;` for every name in `needed` that the file can't use yet. */
export function importEdits(src: string, cst: CstNode, needed: readonly string[]): TextEdit[] {
  const { pkgEnd, imports } = importsOf(cst);
  const missing = [...new Set(needed)].filter((q) => q.includes('.') && !isImported(cst, q)).sort();
  if (missing.length === 0) return [];
  const regular = imports.filter((i) => !i.isStatic);
  if (regular.length > 0) {
    return missing.map((q) => {
      const before = regular.find((i) => i.name > q);
      if (before)
        return {
          start: lineStart(src, before.start),
          end: lineStart(src, before.start),
          text: `import ${q};\n`,
        };
      const last = regular[regular.length - 1]!;
      const at = lineEnd(src, last.end);
      return { start: at, end: at, text: `\nimport ${q};` };
    });
  }
  const block = missing.map((q) => `import ${q};`).join('\n');
  if (imports.length > 0) {
    const first = imports[0]!;
    const at = lineStart(src, first.start);
    return [{ start: at, end: at, text: `${block}\n\n` }];
  }
  if (pkgEnd !== undefined) {
    const at = lineEnd(src, pkgEnd);
    return [{ start: at, end: at, text: `\n\n${block}` }];
  }
  return [{ start: 0, end: 0, text: `${block}\n\n` }];
}
