/**
 * J18 pattern completeness against a real runner (skipped unless JAVALAB_RUNNER_URL is set):
 *   JAVALAB_RUNNER_URL=http://127.0.0.1:7071 pnpm --filter @repo/javalab test patterns.runner
 * Structure, example and every variant compile; each Refactor exercise starts green on its
 * keep-green tests with at least one goal test failing, and its solution passes everything.
 */
import { describe, expect, it } from 'vitest';
import type { Pattern } from '@/core';
import { registry } from '@/registry';
import { createRunnerClient } from '@/runner-client';

const URL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .JAVALAB_RUNNER_URL;

const patterns = registry.patterns();

describe.runIf(URL).each(patterns.map((p) => [p.id, p] as [string, Pattern]))(
  '%s on a real runner',
  (id, p) => {
    const runner = createRunnerClient({ baseUrl: URL! });

    it('structure, example and variants compile', async () => {
      for (const [what, files] of [
        ['structure', p.structure],
        ['example', p.example],
        ...p.javaVariants.map((v) => [v.name, v.files] as const),
      ] as const) {
        const r = await runner.compile({ files });
        expect(
          r.diagnostics.filter((d) => d.severity === 'error'),
          `${id} ${what}`,
        ).toEqual([]);
      }
    }, 60_000);

    it('refactor: the starter keeps green, fails a goal test; the solution passes all', async () => {
      const r = p.refactor!;
      const before = await runner.test({
        files: r.starter,
        tests: { visible: r.keepGreen, hidden: r.goal },
      });
      expect(before.outcome, JSON.stringify(before.diagnostics)).toBe('ok');
      const keep = before.results.filter((t) => !t.hidden);
      const goal = before.results.filter((t) => t.hidden);
      expect(keep.length).toBeGreaterThan(0);
      expect(keep.filter((t) => t.status !== 'pass')).toEqual([]);
      expect(
        goal.some((t) => t.status !== 'pass'),
        'a goal test fails on the starter',
      ).toBe(true);

      const after = await runner.test({
        files: r.solution,
        tests: { visible: r.keepGreen, hidden: r.goal },
      });
      expect(after.outcome, JSON.stringify(after.diagnostics)).toBe('ok');
      expect(after.results.length).toBe(before.results.length);
      expect(after.results.filter((t) => t.status !== 'pass')).toEqual([]);
    }, 60_000);
  },
);
