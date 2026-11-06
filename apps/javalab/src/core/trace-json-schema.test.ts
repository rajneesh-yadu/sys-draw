import { describe, expect, it } from 'vitest';
import { safeParseReadable } from '@repo/platform';
import { TRACE_JSON_SCHEMA_PATH, traceJsonSchema, TraceSchema } from './index';

// Files owned by the Java runner (runner/src/test/resources), read at build time.
const committed: Record<string, unknown> = import.meta.glob(
  '../../../../runner/src/test/resources/trace.schema.json',
  { eager: true, import: 'default' },
);
const golden: Record<string, unknown> = import.meta.glob(
  '../../../../runner/src/test/resources/golden/*/trace.json',
  { eager: true, import: 'default' },
);

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;

describe('Trace JSON Schema for the runner', () => {
  it(`${TRACE_JSON_SCHEMA_PATH} is up to date`, async () => {
    const schema = traceJsonSchema();
    if (env?.['UPDATE_TRACE_SCHEMA'] === '1') {
      const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
        writeFileSync(path: string, data: string): void;
      };
      const here = import.meta.url; // (a variable: Vite rewrites `new URL(…, import.meta.url)`)
      const target = new URL(`../../../../${TRACE_JSON_SCHEMA_PATH}`, here);
      fs.writeFileSync(decodeURIComponent(target.pathname), `${JSON.stringify(schema, null, 2)}\n`);
      return;
    }
    const file = Object.values(committed)[0];
    expect(file, `missing: run pnpm --filter @repo/javalab schema:trace`).toBeDefined();
    expect(file, `stale: run pnpm --filter @repo/javalab schema:trace`).toEqual(schema);
  });

  it('the runner has golden traces', () => {
    expect(Object.keys(golden).length).toBeGreaterThanOrEqual(5);
  });

  it.each(Object.entries(golden).map(([path, trace]) => [path.split('/').at(-2) ?? path, trace]))(
    'golden trace "%s" passes the full TraceSchema (integrity checks included)',
    (_name, trace) => {
      const res = safeParseReadable(TraceSchema, trace);
      expect(res.ok ? [] : res.errors).toEqual([]);
    },
  );
});
