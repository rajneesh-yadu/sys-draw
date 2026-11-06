/**
 * Editor-agnostic descriptions of what the Monaco view draws: diagnostic markers, breakpoints
 * and the player's current line. Pure data so it is testable without Monaco.
 */
import type { CodeBoard, Diagnostic } from '@/core';

export type Breakpoint = CodeBoard['breakpoints'][number];

/** The line the trace player is on (J08 feeds this). */
export interface EditorStep {
  file: string;
  line: number;
}

export type MarkerSeverity = 'error' | 'warning' | 'info';

export interface MarkerSpec {
  severity: MarkerSeverity;
  message: string;
  source: string;
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

export interface DecorationSpec {
  line: number;
  kind: 'breakpoint' | 'current-line';
}

/** Markers for one file. A zero-width range is widened by one column so it stays visible. */
export function markersFor(diagnostics: readonly Diagnostic[], path: string): MarkerSpec[] {
  return diagnostics
    .filter((d) => d.file === path)
    .map((d) => ({
      severity: d.severity,
      message: d.message,
      source: d.source,
      startLineNumber: d.range.startLine,
      startColumn: d.range.startColumn,
      endLineNumber: d.range.endLine,
      endColumn:
        d.range.endLine === d.range.startLine && d.range.endColumn === d.range.startColumn
          ? d.range.endColumn + 1
          : d.range.endColumn,
    }));
}

/** Breakpoint dots and the current-step highlight for one file. */
export function decorationsFor(
  path: string,
  breakpoints: readonly Breakpoint[],
  step: EditorStep | null | undefined,
): DecorationSpec[] {
  const out: DecorationSpec[] = breakpoints
    .filter((b) => b.file === path)
    .map((b) => ({ line: b.line, kind: 'breakpoint' as const }));
  if (step && step.file === path) out.push({ line: step.line, kind: 'current-line' });
  return out;
}

/** Add the breakpoint, or remove it if it is already there. Sorted by file then line. */
export function toggleBreakpoint(
  breakpoints: readonly Breakpoint[],
  file: string,
  line: number,
): Breakpoint[] {
  const has = breakpoints.some((b) => b.file === file && b.line === line);
  const next = has
    ? breakpoints.filter((b) => !(b.file === file && b.line === line))
    : [...breakpoints, { file, line }];
  return next.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

/** Count of errors per file, for the file tree and tabs. */
export function errorCounts(diagnostics: readonly Diagnostic[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of diagnostics) if (d.severity === 'error') out[d.file] = (out[d.file] ?? 0) + 1;
  return out;
}
