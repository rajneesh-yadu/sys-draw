/**
 * A small, predictable Java formatter used on save: re-indents by bracket depth (4 spaces),
 * trims trailing spaces, keeps at most one blank line in a row and ends with one newline.
 * Comments, strings and text blocks are never changed inside. Idempotent.
 */
import { scanJava } from './java-text';

const INDENT = '    ';
const OPEN = new Set(['{', '(', '[']);
const CLOSE = new Set(['}', ')', ']']);

export function formatJava(src: string): string {
  const text = src.replace(/\r\n?/g, '\n');
  const kinds = scanJava(text);
  const out: string[] = [];
  let depth = 0;
  let offset = 0;
  let blank = 0;
  for (const raw of text.split('\n')) {
    const start = offset;
    offset += raw.length + 1;
    const startKind = kinds[start];
    // Inside a text block (continuing from an earlier line): keep the line exactly.
    if (raw.length > 0 && startKind === 'text-block' && kinds[start - 1] === 'text-block') {
      out.push(raw);
      blank = 0;
      continue;
    }
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body === '') {
      blank++;
      if (blank === 1 && out.length > 0) out.push('');
      continue;
    }
    blank = 0;
    const bodyStart = start + lead;
    // Continuation of a block comment: align " * " under the opening "/*".
    if (kinds[bodyStart] === 'block-comment' && !text.startsWith('/*', bodyStart)) {
      out.push(INDENT.repeat(depth) + (body.startsWith('*') ? ' ' : '') + body);
      continue;
    }
    let closersAtStart = 0;
    let counting = true;
    let net = 0;
    for (let i = bodyStart; i < start + raw.length; i++) {
      if (kinds[i] !== 'code') {
        counting = false;
        continue;
      }
      const ch = text[i]!;
      if (CLOSE.has(ch)) {
        net--;
        if (counting) closersAtStart++;
      } else if (OPEN.has(ch)) {
        net++;
        counting = false;
      } else if (ch !== ' ' && ch !== '\t') {
        counting = false;
      }
    }
    const level = Math.max(0, depth - closersAtStart);
    out.push(INDENT.repeat(level) + body.replace(/[ \t]+$/, ''));
    depth = Math.max(0, depth + net);
  }
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.length === 0 ? '' : `${out.join('\n')}\n`;
}
