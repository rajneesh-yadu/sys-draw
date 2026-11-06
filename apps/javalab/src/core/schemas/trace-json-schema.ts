/**
 * The Trace format as a JSON Schema (draft 2020-12), for tools outside this app. The Java runner's
 * tests validate every trace they record against the committed copy in
 * `runner/src/test/resources/trace.schema.json` (refresh it with `pnpm --filter @repo/javalab
 * schema:trace`; a test fails when it is stale).
 *
 * JSON Schema only covers the shape. The integrity checks of `TraceSchema` (step numbers,
 * snapshots, references to heap objects, stdout) are not expressible in it; the runner's golden
 * traces are also parsed with the full `TraceSchema` in `trace-json-schema.test.ts`.
 */
import { z } from 'zod';
import { TraceSchema } from './trace';

/** Repo-relative path of the committed schema file the runner reads. */
export const TRACE_JSON_SCHEMA_PATH = 'runner/src/test/resources/trace.schema.json';

export function traceJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(TraceSchema, { target: 'draft-2020-12' }) as Record<string, unknown>;
}
