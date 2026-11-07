/**
 * J20 Debug items against a real runner (skipped unless JAVALAB_RUNNER_URL is set):
 *   JAVALAB_RUNNER_URL=http://127.0.0.1:7071 pnpm --filter @repo/javalab test debug.runner
 * Each item's buggy code compiles and fails at least one of its tests (the symptom is real);
 * the solution passes every test.
 */
import { describe, expect, it } from 'vitest';
import type { DebugItem } from '@/core';
import { applySolution } from '@/modes';
import { registry } from '@/registry';
import { createRunnerClient } from '@/runner-client';

const URL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .JAVALAB_RUNNER_URL;

const items = registry.debugItems();

describe.runIf(URL).each(items.map((d) => [d.id, d] as [string, DebugItem]))(
  '%s on a real runner',
  (id, d) => {
    const runner = createRunnerClient({ baseUrl: URL! });

    it('the buggy code fails a test; the solution passes them all', async () => {
      const before = await runner.test({
        files: d.files,
        tests: { visible: d.tests, hidden: [] },
        limits: { timeoutMs: 30_000 },
      });
      expect(before.outcome, JSON.stringify(before.diagnostics)).toBe('ok');
      expect(before.results.length).toBeGreaterThan(0);
      expect(
        before.results.some((t) => t.status !== 'pass'),
        `${id}: a test fails on the buggy code`,
      ).toBe(true);

      const after = await runner.test({
        files: applySolution(d.files, d.solution),
        tests: { visible: d.tests, hidden: [] },
        limits: { timeoutMs: 30_000 },
      });
      expect(after.outcome, JSON.stringify(after.diagnostics)).toBe('ok');
      expect(after.results.filter((t) => t.status !== 'pass')).toEqual([]);
    }, 90_000);
  },
);
