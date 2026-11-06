/**
 * HTTP client for the local runner. Every call takes an optional AbortSignal (the UI's Cancel)
 * and fails with a `RunnerError` whose `kind` says what to tell the user:
 * - `offline`: nothing answered (the runner isn't started) — show the start command;
 * - `http`: the runner refused the request (status + its `{ error }` message);
 * - `invalid-response`: the runner answered something this app version doesn't understand;
 * - `aborted`: the caller cancelled.
 */
import type { z } from 'zod';
import { safeParseReadable } from '@repo/platform';
import { TraceSchema, type Trace } from '@/core';
import {
  BytecodeResponseSchema,
  CompileResponseSchema,
  DEFAULT_RUNNER_URL,
  RunnerHealthSchema,
  RUNNER_START_COMMAND,
  TestResponseSchema,
  type BytecodeRequest,
  type BytecodeResponse,
  type CompileRequest,
  type CompileResponse,
  type RunnerHealth,
  type RunnerTestResult,
  type TestRequest,
  type TraceRequest,
} from './protocol';

export type RunnerErrorKind = 'offline' | 'http' | 'invalid-response' | 'aborted';

export class RunnerError extends Error {
  readonly kind: RunnerErrorKind;
  readonly status: number | undefined;
  constructor(kind: RunnerErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'RunnerError';
    this.kind = kind;
    this.status = status;
  }
}

export const isRunnerError = (e: unknown, kind?: RunnerErrorKind): e is RunnerError =>
  e instanceof RunnerError && (kind === undefined || e.kind === kind);

export interface TestRunResponse {
  outcome: 'ok' | 'compile-error' | 'timeout';
  diagnostics: CompileResponse['diagnostics'];
  results: RunnerTestResult[];
  stdout: string;
  stderr: string;
  trace?: Trace;
}

export interface RunnerClient {
  readonly baseUrl: string;
  health(signal?: AbortSignal): Promise<RunnerHealth>;
  compile(req: CompileRequest, signal?: AbortSignal): Promise<CompileResponse>;
  trace(req: TraceRequest, signal?: AbortSignal): Promise<Trace>;
  test(req: TestRequest, signal?: AbortSignal): Promise<TestRunResponse>;
  bytecode(req: BytecodeRequest, signal?: AbortSignal): Promise<BytecodeResponse>;
}

export interface RunnerClientOptions {
  baseUrl?: string;
  /** Defaults to the global fetch. */
  fetch?: typeof fetch;
  /** `/health` gives up after this long (a stopped runner refuses at once; a hung one doesn't). */
  healthTimeoutMs?: number;
}

export function createRunnerClient(options: RunnerClientOptions = {}): RunnerClient {
  const baseUrl = (options.baseUrl ?? DEFAULT_RUNNER_URL).replace(/\/+$/, '');
  const doFetch = options.fetch ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
  const healthTimeoutMs = options.healthTimeoutMs ?? 2000;

  async function call<S extends z.ZodType>(
    path: string,
    schema: S,
    body: unknown,
    signal: AbortSignal | undefined,
  ): Promise<z.output<S>> {
    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        ...(body === undefined
          ? {}
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        ...(signal ? { signal } : {}),
      });
    } catch (e) {
      if (signal?.aborted) throw new RunnerError('aborted', 'Cancelled');
      throw new RunnerError(
        'offline',
        `The Java runner is not reachable at ${baseUrl}. Start it with: ${RUNNER_START_COMMAND}` +
          (e instanceof Error && e.message ? ` (${e.message})` : ''),
      );
    }
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      if (signal?.aborted) throw new RunnerError('aborted', 'Cancelled');
      throw new RunnerError(
        res.ok ? 'invalid-response' : 'http',
        `Runner ${path} answered ${res.status} without JSON`,
        res.status,
      );
    }
    if (!res.ok) {
      const msg =
        typeof json === 'object' &&
        json !== null &&
        typeof (json as { error?: unknown }).error === 'string'
          ? (json as { error: string }).error
          : `HTTP ${res.status}`;
      throw new RunnerError('http', `Runner ${path}: ${msg}`, res.status);
    }
    const parsed = safeParseReadable(schema, json);
    if (!parsed.ok) {
      throw new RunnerError(
        'invalid-response',
        `Runner ${path} sent an unexpected response (is the runner the same version as the app?):\n  - ${parsed.errors.slice(0, 5).join('\n  - ')}`,
      );
    }
    return parsed.value;
  }

  const withTimeout = (ms: number, outer: AbortSignal | undefined) => {
    const timeout = AbortSignal.timeout(ms);
    return outer ? AbortSignal.any([outer, timeout]) : timeout;
  };

  return {
    baseUrl,
    async health(signal) {
      try {
        return await call(
          '/health',
          RunnerHealthSchema,
          undefined,
          withTimeout(healthTimeoutMs, signal),
        );
      } catch (e) {
        // A health check that timed out means "not answering", not "cancelled by the user".
        if (isRunnerError(e, 'aborted') && !signal?.aborted) {
          throw new RunnerError('offline', `The Java runner at ${baseUrl} did not answer`);
        }
        throw e;
      }
    },
    compile: (req, signal) => call('/compile', CompileResponseSchema, req, signal),
    trace: (req, signal) => call('/trace', TraceSchema, req, signal),
    async test(req, signal) {
      const r = await call('/test', TestResponseSchema, req, signal);
      const { trace, ...rest } = r;
      if (trace === undefined || trace === null) return rest;
      const t = safeParseReadable(TraceSchema, trace);
      if (!t.ok) {
        throw new RunnerError(
          'invalid-response',
          `Runner /test sent an invalid trace:\n  - ${t.errors.slice(0, 5).join('\n  - ')}`,
        );
      }
      return { ...rest, trace: t.value };
    },
    bytecode: (req, signal) => call('/bytecode', BytecodeResponseSchema, req, signal),
  };
}
