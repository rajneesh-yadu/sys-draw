/** Runner compiler messages → the app's `Diagnostic` (editor markers). */
import type { Diagnostic } from '@/core';
import type { RunnerDiagnostic } from './protocol';

export interface ConvertedDiagnostics {
  /** Messages with a file and position: shown as editor markers (`source: 'compiler'`). */
  diagnostics: Diagnostic[];
  /** Messages without a file or line (classpath problems, "no main class"): shown as text. */
  global: string[];
}

export function toEditorDiagnostics(list: readonly RunnerDiagnostic[]): ConvertedDiagnostics {
  const diagnostics: Diagnostic[] = [];
  const global: string[] = [];
  for (const d of list) {
    if (!d.file || d.line === undefined || d.line < 1) {
      global.push(d.file ? `${d.file}: ${d.message}` : d.message);
      continue;
    }
    const startLine = d.line;
    const startColumn = Math.max(1, d.column ?? 1);
    let endLine = d.endLine ?? startLine;
    // The runner's endColumn is exclusive; Diagnostic ranges are inclusive.
    let endColumn = d.endColumn !== undefined ? d.endColumn - 1 : startColumn;
    if (endLine < startLine || (endLine === startLine && endColumn < startColumn)) {
      endLine = startLine;
      endColumn = startColumn;
    }
    diagnostics.push({
      file: d.file,
      range: { startLine, startColumn, endLine, endColumn: Math.max(1, endColumn) },
      severity: d.severity,
      message: d.message,
      source: 'compiler',
    });
  }
  return { diagnostics, global };
}

/** "2 errors, 1 warning" (empty when there are none). */
export function diagnosticSummary(list: readonly { severity: string }[]): string {
  const errors = list.filter((d) => d.severity === 'error').length;
  const warnings = list.filter((d) => d.severity === 'warning').length;
  const part = (n: number, w: string) => (n === 0 ? [] : [`${n} ${w}${n === 1 ? '' : 's'}`]);
  return [...part(errors, 'error'), ...part(warnings, 'warning')].join(', ');
}
