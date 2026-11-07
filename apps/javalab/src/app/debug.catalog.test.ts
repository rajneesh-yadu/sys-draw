/**
 * J20 Debug items, without a runner: ten items covering every bug kind, each complete (code that
 * parses, JUnit tests, hints, a solution that only replaces files it has, related entries that
 * exist). debug.runner.test.ts proves the tests fail on the bug and pass on the fix.
 */
import { describe, expect, it } from 'vitest';
import { BUG_KINDS, type DebugItem } from '@/core';
import { parseProject } from '@/model';
import { applySolution } from '@/modes';
import { registry } from '@/registry';
import { isTestFile } from '@/runner-client';

const items = registry.debugItems();

describe('debug catalog', () => {
  it('has 10 items covering every bug kind', () => {
    expect(items).toHaveLength(10);
    expect(new Set(items.map((d) => d.bug))).toEqual(new Set(BUG_KINDS));
  });
});

describe.each(items.map((d) => [d.id, d] as [string, DebugItem]))('%s is complete', (_id, d) => {
  it('buggy code and fix parse; tests are JUnit test files; the fix only replaces code', () => {
    expect(parseProject(d.files).diagnostics).toEqual([]);
    expect(d.files.every((f) => !isTestFile(f))).toBe(true);
    expect(d.tests.every(isTestFile)).toBe(true);
    const paths = new Set(d.files.map((f) => f.path));
    expect(d.solution.every((f) => paths.has(f.path))).toBe(true);
    const fixed = applySolution(d.files, d.solution);
    expect(parseProject(fixed).diagnostics).toEqual([]);
    expect(
      d.solution.some((s) => d.files.find((f) => f.path === s.path)!.content !== s.content),
    ).toBe(true);
  });

  it('related entries exist', () => {
    for (const id of d.related) expect(registry.has(id), id).toBe(true);
  });
});
