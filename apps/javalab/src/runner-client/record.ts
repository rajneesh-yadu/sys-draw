/**
 * Recording: run lesson/pattern code on the runner and keep the result as a `recorded` trace.
 * Used by `pnpm javalab:record` (apps/javalab/scripts/record.mjs). Recorded traces are real runs,
 * so a recording that fails to compile is an error, while an exception or a limit is kept (some
 * lessons are about exceptions) but reported.
 */
import { TraceSchema, type SourceFile, type Trace } from '@/core';
import type { RunnerClient } from './client';
import type { RunLimits } from './protocol';

export interface RecordOptions {
  mainClass?: string;
  javaVersion?: 17 | 21;
  limits?: RunLimits;
  renderHints?: readonly string[];
}

export class RecordingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecordingError';
  }
}

export async function recordTrace(
  client: Pick<RunnerClient, 'trace'>,
  files: readonly SourceFile[],
  options: RecordOptions = {},
): Promise<Trace> {
  if (files.length === 0) throw new RecordingError('No Java files to record');
  const trace = await client.trace({
    files,
    ...(options.mainClass ? { mainClass: options.mainClass } : {}),
    ...(options.javaVersion ? { javaVersion: options.javaVersion } : {}),
    ...(options.limits ? { limits: options.limits } : {}),
    ...(options.renderHints ? { renderHints: options.renderHints } : {}),
  });
  if (trace.outcome === 'compile-error') {
    throw new RecordingError(`Does not compile:\n${trace.stderr.trim()}`);
  }
  const recorded: Trace = { ...trace, source: 'recorded' };
  TraceSchema.parse(recorded);
  return recorded;
}

/** The JSON written to trace.json (stable key order from the runner, 2-space indent). */
export const traceJson = (trace: Trace): string => `${JSON.stringify(trace, null, 2)}\n`;
