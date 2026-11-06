import { describe, expect, it } from 'vitest';
import { FindingSchema, type Rule } from '@/core';
import { parseProject } from '@/model';
import { registry } from '@/registry';
import { PATTERN_FIXTURES, java } from './fixtures/patterns';
import {
  compareFindings,
  detectPatterns,
  errorFindings,
  findingLines,
  reviewModel,
  runRules,
} from './index';

const INITIAL_RULES = [
  'rule.switch-on-type',
  'rule.god-class',
  'rule.refused-bequest',
  'rule.fat-interface',
  'rule.new-in-high-level',
  'rule.public-mutable-field',
  'rule.equals-without-hashcode',
  'rule.mutable-static-state',
  'rule.unsafe-singleton',
  'rule.inheritance-for-reuse',
  'rule.anemic-domain',
  'rule.catch-all-exception',
];

describe('registry rules', () => {
  it('has the 12 initial rules from MODES-RULES.md', () => {
    expect(
      registry
        .rules()
        .map((r) => r.id)
        .sort(),
    ).toEqual([...INITIAL_RULES].sort());
  });

  for (const rule of registry.rules()) {
    describe(rule.id, () => {
      it('ships a failing and a passing fixture', () => {
        expect(rule.fixtures, rule.id).toBeDefined();
      });

      it('the failing fixture gives exactly the expected findings', () => {
        const findings = rule.check(parseProject(rule.fixtures!.failing));
        expect(findingLines(findings).sort()).toEqual([...rule.fixtures!.expect].sort());
        for (const f of findings) {
          expect(FindingSchema.safeParse(f).success).toBe(true);
          expect(f.ruleId).toBe(rule.id);
          expect(f.types.length).toBeGreaterThan(0);
        }
      });

      it('the passing fixture gives none', () => {
        const model = parseProject(rule.fixtures!.passing);
        expect(model.diagnostics).toEqual([]);
        expect(rule.check(model).map((f) => f.message)).toEqual([]);
      });

      it('fixtures parse without errors', () => {
        expect(parseProject(rule.fixtures!.failing).diagnostics).toEqual([]);
      });
    });
  }

  it("no rule fires on another rule's passing fixture with an error", () => {
    for (const rule of registry.rules()) {
      const { findings } = runRules(parseProject(rule.fixtures!.passing));
      expect(errorFindings(findings), rule.id).toEqual([]);
    }
  });
});

describe('J-F9: switch on vehicle type in the fee calculator', () => {
  const files = [
    java(
      'parking/VehicleType.java',
      'package parking;',
      'public enum VehicleType { CAR, BIKE, TRUCK, EV }',
    ),
    java(
      'parking/Vehicle.java',
      'package parking;',
      'public record Vehicle(String plate, VehicleType type) {}',
    ),
    java(
      'parking/FeeCalculator.java',
      'package parking;',
      'public class FeeCalculator {',
      '  public int calculate(Vehicle vehicle, int hours) {',
      '    return switch (vehicle.type()) {',
      '      case CAR -> 20 * hours;',
      '      case BIKE -> 10 * hours;',
      '      case TRUCK, EV -> 40 * hours;',
      '    };',
      '  }',
      '}',
    ),
  ];

  it('raises an Open/Closed finding that suggests the Strategy pattern', () => {
    const { findings } = reviewModel(parseProject(files));
    const f = findings.find((x) => x.ruleId === 'rule.switch-on-type');
    expect(f).toBeDefined();
    expect(f!.file).toBe('parking/FeeCalculator.java');
    expect(f!.range.startLine).toBe(4);
    expect(f!.types).toEqual(['parking.FeeCalculator', 'parking.VehicleType']);
    expect(f!.message).toMatch(/vehicle\.type\(\).*CAR, BIKE, TRUCK and EV.*Strategy/);
    expect(f!.suggestPattern).toBe('pattern.strategy');
    const rule = registry.require('rule.switch-on-type', 'rule') as Rule;
    expect(rule.principle).toBe('OCP');
    expect(registry.has(f!.suggestPattern!)).toBe(true);
  });

  it('the Strategy refactor (the registry example) has no OCP finding and is detected as Strategy', () => {
    const example = (registry.require('pattern.strategy', 'pattern') as { example: typeof files })
      .example;
    const review = reviewModel(parseProject(example));
    expect(review.findings.filter((x) => x.ruleId === 'rule.switch-on-type')).toEqual([]);
    const s = review.patterns.find((p) => p.pattern === 'strategy');
    expect(s?.confidence).toBe('high');
    expect(s?.roles).toEqual(
      expect.arrayContaining([
        { fqn: 'fees.Checkout', role: 'Context' },
        { fqn: 'fees.FeeStrategy', role: 'Strategy' },
        { fqn: 'fees.HourlyFee', role: 'ConcreteStrategy' },
        { fqn: 'fees.FlatFee', role: 'ConcreteStrategy' },
      ]),
    );
  });
});

describe('rule engine', () => {
  const model = parseProject([
    java('a/A.java', 'package a;', 'public class A {', '  public int x;', '}'),
  ]);
  const ok: Rule = {
    ...(registry.require('rule.public-mutable-field', 'rule') as Rule),
  };
  const boom: Rule = {
    ...ok,
    id: 'rule.boom',
    check: () => {
      throw new Error('kaput');
    },
  };
  const bad: Rule = {
    ...ok,
    id: 'rule.bad',
    check: () => [
      {
        ruleId: 'rule.bad',
        severity: 'warn',
        message: '',
        file: 'a/A.java',
        range: model.types[0]!.range,
        types: [],
      },
    ],
  };

  it('isolates rules that throw or return malformed findings', () => {
    const run = runRules(model, [boom, ok, bad]);
    expect(run.findings.map((f) => f.ruleId)).toEqual(['rule.public-mutable-field']);
    expect(run.errors).toHaveLength(2);
    expect(run.errors[0]).toBe('rule.boom: kaput');
    expect(run.errors[1]).toMatch(/^rule\.bad: malformed finding/);
  });

  it('sorts errors first, then by file and line', () => {
    const base = {
      ruleId: 'rule.x',
      message: 'm',
      types: ['a.A'],
      range: { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 },
    };
    const list = [
      { ...base, severity: 'info' as const, file: 'a.java' },
      { ...base, severity: 'warn' as const, file: 'b.java' },
      {
        ...base,
        severity: 'warn' as const,
        file: 'a.java',
        range: { ...base.range, startLine: 9 },
      },
      { ...base, severity: 'error' as const, file: 'z.java' },
    ].sort(compareFindings);
    expect(list.map((f) => `${f.severity} ${f.file}:${f.range.startLine}`)).toEqual([
      'error z.java:1',
      'warn a.java:9',
      'warn b.java:1',
      'info a.java:1',
    ]);
  });

  it('reviews every seeded registry program without rule errors', () => {
    // Lessons whose bug is the lesson: the finding must fire there, and nothing else may.
    const intentional: Record<string, string[]> = {
      'lesson.collections.hashset': ['rule.equals-without-hashcode'],
    };
    const programs = [
      ...registry.lessons().map((l) => ({ id: l.id, files: l.files })),
      ...registry.patterns().flatMap((p) =>
        [p.structure, p.example, ...p.javaVariants.map((v) => v.files)].map((files) => ({
          id: p.id,
          files,
        })),
      ),
    ];
    for (const { id, files } of programs) {
      const r = reviewModel(parseProject(files));
      expect(r.errors).toEqual([]);
      const ids = errorFindings(r.findings).map((f) => f.ruleId);
      expect(ids, id).toEqual(intentional[id] ?? []);
    }
  });

  it('runs on an empty model', () => {
    expect(reviewModel(parseProject([]))).toEqual({ findings: [], patterns: [], errors: [] });
  });
});

describe('pattern detection', () => {
  for (const fx of PATTERN_FIXTURES) {
    it(fx.name, () => {
      const model = parseProject(fx.files);
      expect(model.diagnostics).toEqual([]);
      const found = detectPatterns(model);
      for (const want of fx.expect) {
        const m = found.find(
          (x) => x.pattern === want.pattern && x.key === `${want.pattern}:${want.anchor}`,
        );
        expect(
          m,
          `${want.pattern} at ${want.anchor} in ${found.map((x) => x.key).join(', ')}`,
        ).toBeDefined();
        expect(m!.confidence, m!.evidence.join('; ')).toBe(want.confidence);
        for (const [fqn, role] of Object.entries(want.roles)) {
          expect(m!.roles, `${fqn} as ${role}`).toContainEqual({ fqn, role });
        }
        expect(m!.evidence.length).toBeGreaterThan(0);
      }
      for (const p of fx.absent ?? []) {
        expect(
          found.filter((x) => x.pattern === p).map((x) => x.key),
          `no ${p}`,
        ).toEqual([]);
      }
    });
  }

  it('labels a bare look-alike with low confidence (heuristic)', () => {
    const model = parseProject([
      java('x/Rule.java', 'package x;', 'public interface Rule { boolean ok(String s); }'),
      java(
        'x/A.java',
        'package x;',
        'public class A implements Rule { public boolean ok(String s) { return true; } }',
      ),
      java('x/B.java', 'package x;', 'public abstract class B implements Rule {}'),
      java(
        'x/C.java',
        'package x;',
        'public class C extends B { public boolean ok(String s) { return false; } }',
      ),
      java('x/Holder.java', 'package x;', 'public abstract class Holder {', '  Rule rule;', '}'),
    ]);
    const s = detectPatterns(model).find((m) => m.pattern === 'strategy');
    expect(s?.confidence).toBe('low');
  });
});
