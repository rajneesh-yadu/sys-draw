/**
 * The runner's HTTP contract (runner/README.md "API"), as Zod schemas. Every response is
 * validated before the UI sees it, so a runner from another version fails with a clear message
 * instead of a broken view. Traces use the app's own `TraceSchema`.
 */
import { z } from 'zod';
import { TestResultSchema, type JavaVersion, type SourceFile } from '@/core';

/** Where the runner listens (it only accepts localhost). */
export const DEFAULT_RUNNER_URL = 'http://127.0.0.1:7071';
/** What to type, from the repo folder, to start the runner. */
export const RUNNER_START_COMMAND = 'pnpm runner';

export const RunnerHealthSchema = z.object({
  name: z.string(),
  version: z.string(),
  jdk: z.string(),
  ready: z.boolean(),
  javaVersions: z.array(z.number().int()),
  limits: z
    .object({
      timeoutMs: z.number(),
      maxSteps: z.number(),
      maxOutputBytes: z.number(),
    })
    .loose()
    .optional(),
  endpoints: z.array(z.string()).optional(),
});
export type RunnerHealth = z.infer<typeof RunnerHealthSchema>;

/** A compiler message. Positions are 1-based; `endColumn` is exclusive (one past the last char). */
export const RunnerDiagnosticSchema = z.object({
  file: z.string().optional(),
  line: z.number().int().optional(),
  column: z.number().int().optional(),
  endLine: z.number().int().optional(),
  endColumn: z.number().int().optional(),
  severity: z.enum(['error', 'warning', 'info']),
  message: z.string(),
  code: z.string().optional(),
});
export type RunnerDiagnostic = z.infer<typeof RunnerDiagnosticSchema>;

export const CompileResponseSchema = z.object({
  ok: z.boolean(),
  diagnostics: z.array(RunnerDiagnosticSchema),
  classes: z.array(z.string()),
  mainClasses: z.array(z.string()),
});
export type CompileResponse = z.infer<typeof CompileResponseSchema>;

/** A test result plus the method it came from (needed to trace that one test). */
export const RunnerTestResultSchema = TestResultSchema.extend({
  className: z.string().optional(),
  methodName: z.string().optional(),
});
export type RunnerTestResult = z.infer<typeof RunnerTestResultSchema>;

export const TestResponseSchema = z.object({
  outcome: z.enum(['ok', 'compile-error', 'timeout']),
  diagnostics: z.array(RunnerDiagnosticSchema),
  results: z.array(RunnerTestResultSchema),
  stdout: z.string(),
  stderr: z.string(),
  /** Validated separately with `TraceSchema` (it can be large). */
  trace: z.unknown().optional(),
});

export const BytecodeResponseSchema = z.object({
  ok: z.boolean(),
  diagnostics: z.array(RunnerDiagnosticSchema),
  classes: z.array(z.object({ className: z.string(), file: z.string(), javap: z.string() })),
});
export type BytecodeResponse = z.infer<typeof BytecodeResponseSchema>;

export interface RunLimits {
  timeoutMs?: number;
  maxSteps?: number;
  maxOutputBytes?: number;
}

export interface CompileRequest {
  files: readonly SourceFile[];
  javaVersion?: JavaVersion;
}
export interface TraceRequest extends CompileRequest {
  mainClass?: string;
  args?: readonly string[];
  stdin?: string;
  limits?: RunLimits;
  /** Classes whose real internals the trace should include (renderers, J12). */
  renderHints?: readonly string[];
}
export interface TestRequest extends CompileRequest {
  tests: { visible: readonly SourceFile[]; hidden: readonly SourceFile[] };
  limits?: RunLimits;
  /** `pkg.LotTest#method`: also return a trace of that one test. */
  traceTest?: string;
  renderHints?: readonly string[];
}
export interface BytecodeRequest extends CompileRequest {
  classes?: readonly string[];
}
