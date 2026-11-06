/**
 * Text helpers for the code generator: offset-based edits, line and indentation lookups, block
 * removal, and small Java snippets (default values, identifiers). Pure string work, no parsing.
 */

/** Replace `[start, end)` with `text` (an insert when start === end). Offsets are 0-based. */
export interface TextEdit {
  start: number;
  end: number;
  text: string;
}

/**
 * Apply non-overlapping edits. Inserts at the same offset keep their order in `edits`.
 * Throws on overlap (a code generator bug, never user input).
 */
export function applyEdits(src: string, edits: readonly TextEdit[]): string {
  const sorted = edits
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.start - b.e.start || a.e.end - b.e.end || a.i - b.i);
  let out = '';
  let at = 0;
  for (const { e } of sorted) {
    if (e.start < at || e.end < e.start || e.end > src.length) {
      throw new Error(`Overlapping or invalid edit at ${e.start}-${e.end}`);
    }
    out += src.slice(at, e.start) + e.text;
    at = e.end;
  }
  return out + src.slice(at);
}

/** 0-based offset of a 1-based line/column. */
export function offsetAt(src: string, line: number, column: number): number {
  let off = 0;
  for (let l = 1; l < line; l++) {
    const nl = src.indexOf('\n', off);
    if (nl === -1) return src.length;
    off = nl + 1;
  }
  return Math.min(src.length, off + column - 1);
}

export function lineStart(src: string, off: number): number {
  return src.lastIndexOf('\n', off - 1) + 1;
}

/** Offset of the '\n' ending the line of `off` (or the end of the source). */
export function lineEnd(src: string, off: number): number {
  const nl = src.indexOf('\n', off);
  return nl === -1 ? src.length : nl;
}

/** Leading whitespace of the line containing `off`. */
export function indentAt(src: string, off: number): string {
  const s = lineStart(src, off);
  return /^[ \t]*/.exec(src.slice(s))![0];
}

/** True when only whitespace sits between `from` and `to`. */
export function blankBetween(src: string, from: number, to: number): boolean {
  return /^\s*$/.test(src.slice(from, to));
}

/** One indentation step used by the file: a tab, or the smallest space indent seen (default 4). */
export function indentUnit(src: string): string {
  let best: number | undefined;
  for (const line of src.split('\n')) {
    const m = /^([ \t]+)\S/.exec(line);
    if (!m) continue;
    if (m[1]!.startsWith('\t')) return '\t';
    const n = m[1]!.length;
    if (best === undefined || n < best) best = n;
  }
  return ' '.repeat(best ?? 4);
}

/** Indent every line of a block. */
export function indentBlock(lines: readonly string[], indent: string): string {
  return lines.map((l) => (l ? indent + l : l)).join('\n');
}

/**
 * Range that removes a whole declaration `[start, end)` cleanly: its own lines (when nothing
 * else is on them), comment lines directly above it, and one of the blank lines around it.
 */
export function blockRemoval(src: string, start: number, end: number): TextEdit {
  let s = start;
  let e = end;
  const ls = lineStart(src, s);
  if (blankBetween(src, ls, s)) {
    s = ls;
    // Comment lines directly above (Javadoc, // notes) go with the declaration.
    while (s > 0) {
      const prev = lineStart(src, s - 1);
      const text = src.slice(prev, s - 1).trim();
      if (/^(\/\/|\/\*|\*)/.test(text) && text !== '') s = prev;
      else break;
    }
  }
  const le = lineEnd(src, e);
  if (blankBetween(src, e, le)) e = Math.min(src.length, le + 1);
  if (s === lineStart(src, s) && e === lineStart(src, e)) {
    // Both a blank line above and (a blank line or the closing brace) below: drop the one above.
    const prevBlank =
      s >= 2 && src[s - 1] === '\n' && blankBetween(src, lineStart(src, s - 1), s - 1);
    const nextLine = src.slice(e, lineEnd(src, e)).trim();
    if (prevBlank && (nextLine === '' || nextLine.startsWith('}'))) s = lineStart(src, s - 1);
  }
  return { start: s, end: e, text: '' };
}

/** Remove a word (modifier keyword) and the whitespace after it. */
export function wordRemoval(src: string, start: number, end: number): TextEdit {
  let e = end;
  while (e < src.length && (src[e] === ' ' || src[e] === '\t')) e++;
  return { start, end: e, text: '' };
}

export const JAVA_KEYWORDS = new Set(
  (
    'abstract assert boolean break byte case catch char class const continue default do double ' +
    'else enum extends final finally float for goto if implements import instanceof int interface ' +
    'long native new package private protected public return short static strictfp super switch ' +
    'synchronized this throw throws transient try void volatile while true false null var record ' +
    'yield sealed permits non-sealed _'
  ).split(' '),
);

export function isIdentifier(name: string): boolean {
  return /^[A-Za-z_$][\w$]*$/.test(name) && !JAVA_KEYWORDS.has(name);
}

/** A value of the type that compiles (for stubs and constructor arguments). */
export function defaultValue(type: string): string {
  switch (type.trim()) {
    case 'byte':
    case 'short':
    case 'int':
      return '0';
    case 'long':
      return '0L';
    case 'float':
      return '0f';
    case 'double':
      return '0.0';
    case 'char':
      return "'\\0'";
    case 'boolean':
      return 'false';
    default:
      return 'null';
  }
}

export const lowerFirst = (s: string) => (s ? s[0]!.toLowerCase() + s.slice(1) : s);
export const upperFirst = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** `spots` → `spot`, `boxes` → `box`, `entries` → `entry` (best effort, for adder names). */
export function singular(name: string): string {
  if (/ies$/.test(name) && name.length > 3) return name.slice(0, -3) + 'y';
  if (/(s|x|z|ch|sh)es$/.test(name)) return name.slice(0, -2);
  if (/[^s]s$/.test(name)) return name.slice(0, -1);
  return name;
}

/** `Spot` → `spots`, `Entry` → `entries`, `Box` → `boxes`. */
export function plural(name: string): string {
  if (/[^aeiou]y$/.test(name)) return name.slice(0, -1) + 'ies';
  if (/(s|x|z|ch|sh)$/.test(name)) return name + 'es';
  return name + 's';
}
