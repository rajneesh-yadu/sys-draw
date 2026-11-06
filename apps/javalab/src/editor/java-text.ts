/**
 * Small lexical helpers for Java source: a scanner that tells code apart from comments and
 * string/char/text-block literals, and minimal text edits (rename the top-level type, set the
 * package line). Not a parser — J05's model module owns real parsing.
 */

/** What each character of the source is part of. */
export type CharKind = 'code' | 'line-comment' | 'block-comment' | 'string' | 'char' | 'text-block';

/** One kind per character of `src` (same length). Delimiters belong to their literal/comment. */
export function scanJava(src: string): CharKind[] {
  const kinds: CharKind[] = new Array<CharKind>(src.length);
  let i = 0;
  const mark = (from: number, to: number, k: CharKind) => {
    for (let j = from; j < to && j < src.length; j++) kinds[j] = k;
  };
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '/' && next === '/') {
      const end = src.indexOf('\n', i);
      const to = end === -1 ? src.length : end;
      mark(i, to, 'line-comment');
      i = to;
    } else if (c === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      const to = end === -1 ? src.length : end + 2;
      mark(i, to, 'block-comment');
      i = to;
    } else if (c === '"' && src.startsWith('"""', i)) {
      let j = i + 3;
      while (j < src.length && !(src.startsWith('"""', j) && src[j - 1] !== '\\')) j++;
      const to = Math.min(src.length, j + 3);
      mark(i, to, 'text-block');
      i = to;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      const to = Math.min(src.length, j + 1);
      mark(i, to, c === '"' ? 'string' : 'char');
      i = to;
    } else {
      kinds[i] = 'code';
      i++;
    }
  }
  return kinds;
}

/** `src` with every comment and literal character (except newlines) replaced by a space. */
export function maskJava(src: string): string {
  const kinds = scanJava(src);
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    out += kinds[i] === 'code' || ch === '\n' ? ch : ' ';
  }
  return out;
}

/** 1-based line and column of an offset. */
export function positionAt(src: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset && i < src.length; i++) {
    if (src[i] === '\n') {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}

const IDENT = '[A-Za-z_$][\\w$]*';

/**
 * Rename the type `from` to `to` inside one file: its declaration, its constructors and any
 * other use in this file's code (never in comments or strings). Other files are left alone on
 * purpose — they show "cannot find symbol" until the user fixes them.
 */
export function renameTypeInFile(src: string, from: string, to: string): string {
  if (from === to) return src;
  const masked = maskJava(src);
  const re = new RegExp(`(?<![\\w$.])${escapeRe(from)}(?![\\w$])`, 'g');
  let out = '';
  let last = 0;
  for (const m of masked.matchAll(re)) {
    out += src.slice(last, m.index) + to;
    last = m.index + from.length;
  }
  return out + src.slice(last);
}

/** Set (or add, or remove when `pkg` is '') the `package x.y;` line. */
export function setPackage(src: string, pkg: string): string {
  const masked = maskJava(src);
  const m = new RegExp(
    `^\\s*package\\s+(${IDENT}(?:\\s*\\.\\s*${IDENT})*)\\s*;[^\\n]*\\n?`,
    'm',
  ).exec(masked);
  const line = pkg ? `package ${pkg};\n` : '';
  if (m) {
    const current = m[1]!.replace(/\s+/g, '');
    if (current === pkg) return src;
    const start = m.index + (m[0].length - m[0].trimStart().length);
    const rest = src.slice(m.index + m[0].length);
    return src.slice(0, start) + line + (pkg ? rest : rest.replace(/^\n/, ''));
  }
  if (!pkg) return src;
  return `${line}\n${src}`;
}

/** The package declared in the file, or '' (default package). */
export function declaredPackage(src: string): string {
  const m = new RegExp(`^\\s*package\\s+(${IDENT}(?:\\s*\\.\\s*${IDENT})*)\\s*;`, 'm').exec(
    maskJava(src),
  );
  return m ? m[1]!.replace(/\s+/g, '') : '';
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
