/**
 * J18 registry completeness: every pattern entry has what J-F10 asks for — roles, structure code
 * the class diagram can draw, a realistic example with a recorded trace the sequence diagram can
 * draw, when / when-not, Java variants, related links, interview questions and a Refactor-mode
 * exercise whose design checks hold. The runner half (code compiles, refactor tests go from
 * failing to green) is patterns.runner.test.ts.
 */
import { describe, expect, it } from 'vitest';
import type { Pattern, SourceFile } from '@/core';
import { parseProject } from '@/model';
import { registry } from '@/registry';
import { detectPatterns, errorFindings, runRules } from '@/rules';
import { buildSequence } from '@/views';

/** The catalog in CURRICULUM.md, by session. J18b/J18c add their lists here. */
const CATALOG: Record<string, string[]> = {
  creational: ['singleton', 'factory-method', 'abstract-factory', 'builder', 'prototype'],
  structural: ['adapter', 'bridge', 'composite', 'decorator', 'facade', 'flyweight', 'proxy'],
};

/** Toy domains the spec rules out for examples ("realistic example, not shapes/animals"). */
const TOY = /\b(Shape|Circle|Square|Rectangle|Triangle|Animal|Dog|Cat|Duck|Cow|Foo|Bar|Baz)\b/;

const patterns = registry.patterns();

const typesOf = (files: readonly SourceFile[]) => parseProject(files).types;

function checkFails(check: string, files: readonly SourceFile[]): string | undefined {
  const model = parseProject(files);
  if (check.startsWith('pattern:')) {
    const want = check.slice('pattern:'.length);
    return detectPatterns(model).some((m) => m.pattern === want && m.confidence !== 'low')
      ? undefined
      : `${want} not detected (found ${
          detectPatterns(model)
            .map((m) => m.key)
            .join(', ') || 'none'
        })`;
  }
  const found = runRules(model).findings.filter((f) => f.ruleId === check);
  return found.length === 0 ? undefined : found.map((f) => f.message).join('; ');
}

describe('pattern catalog', () => {
  for (const [category, slugs] of Object.entries(CATALOG)) {
    it(`has every ${category} pattern from CURRICULUM.md`, () => {
      const have = patterns.filter((p) => p.category === category).map((p) => p.id);
      expect(have.sort()).toEqual(expect.arrayContaining(slugs.map((s) => `pattern.${s}`)));
    });
  }
});

describe.each(patterns.map((p) => [p.id, p] as [string, Pattern]))('%s is complete', (id, p) => {
  it('explains itself', () => {
    expect(p.roles.length, 'roles').toBeGreaterThanOrEqual(2);
    expect(p.whenToUse.length, 'whenToUse').toBeGreaterThanOrEqual(2);
    expect(p.whenNotToUse.length, 'whenNotToUse').toBeGreaterThanOrEqual(2);
    expect(p.interviewQs.length, 'interviewQs').toBeGreaterThanOrEqual(3);
    expect(p.related.length, 'related').toBeGreaterThanOrEqual(1);
    expect(p.javaVariants.length, 'javaVariants').toBeGreaterThanOrEqual(1);
  });

  it('has structure code that parses into a diagram', () => {
    const model = parseProject(p.structure);
    expect(model.diagnostics).toEqual([]);
    expect(model.types.length).toBeGreaterThanOrEqual(2);
    expect(model.relations.length).toBeGreaterThanOrEqual(1);
  });

  it('has a realistic example with a main class, and clean variants', () => {
    expect(p.example.length).toBeGreaterThanOrEqual(2);
    expect(p.example.some((f) => /static void main\(String\[\] args\)/.test(f.content))).toBe(true);
    for (const files of [p.structure, p.example, ...p.javaVariants.map((v) => v.files)]) {
      expect(parseProject(files).diagnostics, id).toEqual([]);
      for (const t of typesOf(files)) expect(t.name, `${id}: toy example`).not.toMatch(TOY);
    }
  });

  it('has a recorded trace of the example that draws a sequence diagram', async () => {
    const t = await registry.loadTrace(p.id);
    expect(t.files).toEqual(p.example);
    expect(t.outcome).toBe('ok');
    expect(t.stdout.trim()).not.toBe('');
    // Main plus at least two of the pattern's participants talking to each other
    const seq = buildSequence(t);
    expect(seq.lifelines.length).toBeGreaterThanOrEqual(3);
    expect(seq.messages.length).toBeGreaterThanOrEqual(4);
  });

  it('is detected in its own example when a detector exists', () => {
    const own = detectPatterns(parseProject(p.example)).filter((m) => m.patternId === p.id);
    const anyDetector = detectPatterns(parseProject(p.structure)).some((m) => m.patternId === p.id);
    if (anyDetector || own.length > 0) {
      expect(own.map((m) => m.confidence)).toEqual(expect.arrayContaining(['high']));
    }
  });

  it('has a Refactor-mode exercise whose design checks hold', () => {
    const r = p.refactor;
    expect(r, 'refactor exercise').toBeDefined();
    if (!r) return;
    expect(parseProject(r.starter).diagnostics).toEqual([]);
    expect(parseProject(r.solution).diagnostics).toEqual([]);
    for (const check of r.checks) {
      expect(checkFails(check, r.solution), `${check} on the solution`).toBeUndefined();
    }
    // the solution is clean code; the starter is allowed its smells
    expect(errorFindings(runRules(parseProject(r.solution)).findings)).toEqual([]);
    // the shape changes: the starter does not already satisfy every check
    if (r.checks.length > 0) {
      expect(r.checks.some((c) => checkFails(c, r.starter) !== undefined)).toBe(true);
    }
  });
});
