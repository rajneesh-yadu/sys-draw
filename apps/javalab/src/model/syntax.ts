/** Runs java-parser on one file and turns its first lexing/parsing error into a Diagnostic. */
import { parse } from 'java-parser';
import type { Diagnostic } from '@/core';
import type { CstNode } from './cst';

export type ParseResult = { ok: true; cst: CstNode } | { ok: false; diagnostic: Diagnostic };

const HEAD = /^Sad sad panda, (lexing|parsing) errors detected in line: (\w+), column: (\w+)!\n/;

export function parseFile(path: string, src: string): ParseResult {
  try {
    return { ok: true, cst: parse(src) as CstNode };
  } catch (e) {
    return {
      ok: false,
      diagnostic: syntaxDiagnostic(path, src, e instanceof Error ? e.message : String(e)),
    };
  }
}

/** Exported for tests. */
export function syntaxDiagnostic(path: string, src: string, raw: string): Diagnostic {
  const head = HEAD.exec(raw);
  const lines = src.split('\n');
  let line = head ? Number(head[2]) : NaN;
  let column = head ? Number(head[3]) : NaN;
  const atEnd = !Number.isFinite(line) || !Number.isFinite(column);
  if (atEnd) {
    // End of file: point at the last non-empty line's last character.
    let l = lines.length;
    while (l > 1 && lines[l - 1]!.trim() === '') l--;
    line = Math.max(1, l);
    column = Math.max(1, (lines[line - 1] ?? '').length);
  }
  const text = lines[line - 1] ?? '';
  const word = /^[\w$]+/.exec(text.slice(column - 1))?.[0] ?? text[column - 1] ?? '';
  const length = Math.max(1, word.length);
  return {
    file: path,
    range: { startLine: line, startColumn: column, endLine: line, endColumn: column + length - 1 },
    severity: 'error',
    message: cleanMessage(
      head ? raw.slice(head[0].length) : raw,
      head?.[1] === 'lexing',
      atEnd,
      word,
    ),
    source: 'parser',
  };
}

function cleanMessage(body: string, lexing: boolean, atEnd: boolean, word: string): string {
  const first = (body.split('\n')[0] ?? '').replace(/!$/, '');
  if (lexing) {
    const ch = /->(.)<-/.exec(first)?.[1];
    return ch ? `Illegal character '${ch}'` : 'Illegal character';
  }
  const expecting = /^Expecting (?:token of type )?--> (.*?) <-- but found --> (.*?) <--/.exec(
    first,
  );
  if (expecting) {
    const found = expecting[2] === "''" || atEnd ? 'end of file' : expecting[2];
    return `Syntax error: expected ${expecting[1]} but found ${found}`;
  }
  if (atEnd) return 'Syntax error: unexpected end of file';
  return word ? `Syntax error on '${word}'` : 'Syntax error';
}
