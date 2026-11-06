import { describe, expect, it } from 'vitest';
import { safeParseReadable } from '@repo/platform';
import {
  LldProblemSchema,
  type CodeModel,
  type ProblemProgress,
  type TestResult,
  type TypeModel,
} from '@/core';
import { registry } from '@/registry';
import {
  changedFiles,
  checkStep,
  extractNouns,
  groupResults,
  highlightNouns,
  isStarterCode,
  newProgress,
  problemTestRequest,
  referenceStages,
  scoreRubric,
  singular,
  uncompiledFollowUps,
  type ProblemInputs,
} from './index';

const parkingLot = registry.lldProblems().find((p) => p.id === 'lld.parking-lot')!;

const range = { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 };
const type = (name: string, methods: string[] = []): TypeModel => ({
  fqn: `parking.${name}`,
  name,
  pkg: 'parking',
  file: `parking/${name}.java`,
  range,
  kind: 'class',
  modifiers: [],
  typeParams: [],
  annotations: [],
  implements: [],
  fields: [],
  methods: methods.map((m) => ({
    name: m,
    params: [],
    returns: 'void',
    visibility: 'public',
    static: false,
    abstract: false,
    override: false,
    calls: [],
    instantiates: [],
    range,
  })),
});

function inputs(
  over: Partial<ProblemInputs> = {},
  progress: Partial<ProblemProgress> = {},
): ProblemInputs {
  const model: CodeModel = { types: [], relations: [], diagnostics: [] };
  return {
    problem: parkingLot,
    progress: { ...newProgress(parkingLot, 't'), ...progress },
    files: parkingLot.starter,
    snapshots: [],
    model,
    findings: [],
    patterns: [],
    ...over,
  };
}
const step = (id: string) => parkingLot.steps.find((s) => s.id === id)!;
const pass = (name: string, hidden = false): TestResult => ({
  name,
  status: 'pass',
  hidden,
  durationMs: 1,
});
const fail = (name: string, hidden = false): TestResult => ({
  name,
  status: 'fail',
  hidden,
  durationMs: 1,
  message: 'nope',
});

describe('the parking-lot entry (J15)', () => {
  it('is complete: 9 steps, starter, tests, 3 follow-ups, 2 references with every follow-up', () => {
    expect(parkingLot.steps.map((s) => s.id)).toEqual([
      'clarify',
      'actors',
      'entities',
      'relationships',
      'behaviour',
      'patterns',
      'implement',
      'concurrency',
      'extend',
    ]);
    expect(parkingLot.starter.map((f) => f.path)).toContain('parking/ParkingLot.java');
    expect(parkingLot.tests.visible).toHaveLength(1);
    expect(parkingLot.tests.hidden).toHaveLength(1);
    expect(parkingLot.tests.concurrency).toHaveLength(1);
    expect(parkingLot.followUps.map((f) => f.id)).toEqual([
      'new-vehicle',
      'monthly-pass',
      'ev-charging',
    ]);
    expect(parkingLot.referenceSolutions).toHaveLength(2);
    for (const s of parkingLot.referenceSolutions) {
      expect(referenceStages(parkingLot, s).map((x) => x.id)).toEqual([
        'base',
        'new-vehicle',
        'monthly-pass',
        'ev-charging',
      ]);
    }
    expect(parkingLot.rubric.reduce((n, r) => n + r.weight, 0)).toBe(100);
  });

  it('the starter is starter code; its TODOs throw', () => {
    expect(isStarterCode(parkingLot, [...parkingLot.starter, ...parkingLot.tests.visible])).toBe(
      true,
    );
    const edited = parkingLot.starter.map((f) =>
      f.path.endsWith('ParkingLot.java') ? { ...f, content: `${f.content}\n// mine` } : f,
    );
    expect(isStarterCode(parkingLot, edited)).toBe(false);
    // whitespace-only edits still count as the starter
    const spaced = parkingLot.starter.map((f) => ({ ...f, content: `${f.content}   \n\n` }));
    expect(isStarterCode(parkingLot, spaced)).toBe(true);
  });

  it('schema: follow-up ids referenced by the rubric and the references must exist', () => {
    const bad = {
      ...parkingLot,
      rubric: parkingLot.rubric.map((r) =>
        r.id === 'new-vehicle-type' ? { ...r, check: 'followup-files:2:bus' } : r,
      ),
      referenceSolutions: [
        {
          ...parkingLot.referenceSolutions[0]!,
          followUps: [{ id: 'teleport', files: [], notes: '' }],
        },
      ],
    };
    const res = safeParseReadable(LldProblemSchema, bad);
    expect(res.ok ? [] : res.errors).toEqual([
      'rubric[2].check: No follow-up "bus"',
      'referenceSolutions[0].followUps[0].id: No follow-up "teleport"',
    ]);
  });
});

describe('noun extraction', () => {
  it('finds the entities in the requirements, compounds included', () => {
    const nouns = extractNouns([
      ...parkingLot.requirements.functional,
      ...parkingLot.requirements.nonFunctional,
    ]).map((n) => n.className);
    for (const n of [
      'Floor',
      'Spot',
      'Vehicle',
      'Ticket',
      'Driver',
      'Fee',
      'Bike',
      'Car',
      'Truck',
      'ParkingSpot',
      'DisplayBoard',
      'Lot',
    ]) {
      expect(nouns).toContain(n);
    }
    for (const n of ['The', 'Park', 'Different', 'Several', 'Same']) expect(nouns).not.toContain(n);
  });

  it('highlights nouns in place and singularises', () => {
    expect(highlightNouns('Display boards show free spots.')).toEqual([
      { text: 'Display boards', noun: 'display board' },
      { text: ' show free ' },
      { text: 'spots', noun: 'spot' },
      { text: '.' },
    ]);
    expect(['spots', 'entries', 'boxes', 'class', 'sizes'].map(singular)).toEqual([
      'spot',
      'entry',
      'box',
      'class',
      'size',
    ]);
  });
});

describe('files and follow-up changes', () => {
  it('counts changed existing files, not new ones or tests', () => {
    const before = [
      { path: 'p/A.java', content: 'class A {}' },
      { path: 'p/B.java', content: 'class B {}' },
      { path: 'p/ATest.java', content: 'import org.junit.jupiter.api.Test; class ATest {}' },
    ];
    const after = [
      { path: 'p/A.java', content: 'class A {}  \n' },
      { path: 'p/B.java', content: 'class B { int x; }' },
      { path: 'p/C.java', content: 'class C {}' },
      {
        path: 'p/ATest.java',
        content: 'import org.junit.jupiter.api.Test; class ATest { int y; }',
      },
    ];
    expect(changedFiles(before, after)).toEqual({
      changed: ['p/B.java'],
      added: ['p/C.java'],
      deleted: [],
    });
    expect(changedFiles(after, before.slice(0, 1))).toEqual({
      changed: [],
      added: [],
      deleted: ['p/B.java', 'p/C.java'],
    });
  });

  it('reference stages apply each follow-up on the previous one', () => {
    const [a, b] = parkingLot.referenceSolutions.map((s) => referenceStages(parkingLot, s));
    expect(a![1]!.changes).toEqual({
      changed: ['parking/RateCard.java'],
      added: ['parking/Van.java'],
      deleted: [],
    });
    expect(b![1]!.changes).toEqual({ changed: [], added: ['parking/Van.java'], deleted: [] });
    expect(a![3]!.files.map((f) => f.path)).toContain('parking/Van.java');
  });
});

describe('test requests and groups', () => {
  it('sends hidden + concurrency as hidden, started follow-ups as visible', () => {
    const progress = { followUps: [{ id: 'monthly-pass', startedAt: 't', snapshotId: 's' }] };
    const req = problemTestRequest(
      parkingLot,
      progress,
      [...parkingLot.starter, ...parkingLot.tests.visible],
      21,
    );
    expect(req.files).toEqual(parkingLot.starter);
    expect(req.tests.visible.map((f) => f.path)).toEqual([
      'parking/ParkingLotTest.java',
      'parking/MonthlyPassFollowUpTest.java',
    ]);
    expect(req.tests.hidden.map((f) => f.path)).toEqual([
      'parking/ParkingLotHiddenTest.java',
      'parking/ParkingLotConcurrencyTest.java',
    ]);
    expect(req.limits?.timeoutMs).toBe(30_000);
    expect(
      problemTestRequest(parkingLot, progress, [], 21, ['followup:monthly-pass']).tests.visible,
    ).toHaveLength(1);
  });

  it('groups results by test class', () => {
    const g = groupResults(parkingLot, undefined, [
      pass('ParkingLotTest.a()'),
      fail('ParkingLotHiddenTest.b()', true),
      pass('ParkingLotHiddenTest.c()', true),
      pass('Stray.d()'),
    ]);
    expect(g.map((x) => [x.id, x.passed, x.total])).toEqual([
      ['visible', 1, 1],
      ['hidden', 1, 2],
      ['concurrency', 0, 0],
    ]);
  });

  it('skips only follow-up groups when they are the only files that fail to compile', () => {
    const p = { followUps: [{ id: 'new-vehicle', startedAt: 't', snapshotId: 's' }] };
    expect(uncompiledFollowUps(parkingLot, p, ['parking/VanFollowUpTest.java'])).toEqual([
      'followup:new-vehicle',
    ]);
    expect(
      uncompiledFollowUps(parkingLot, p, [
        'parking/VanFollowUpTest.java',
        'parking/ParkingLot.java',
      ]),
    ).toEqual([]);
    expect(uncompiledFollowUps(parkingLot, p, ['parking/ParkingLotTest.java'])).toEqual([]);
  });
});

describe('step checks', () => {
  it('clarify, actors, entities, behaviour', () => {
    expect(checkStep(step('clarify'), inputs()).done).toBe(false);
    expect(checkStep(step('clarify'), inputs({}, { clarified: 'before-coding' }))).toMatchObject({
      done: true,
      detail: 'Answered before coding.',
    });
    expect(checkStep(step('actors'), inputs({}, { useCases: ['a'] })).detail).toBe(
      '0 actor(s), 1 use case(s) — add an actor, 2 more use case(s)',
    );
    expect(
      checkStep(step('actors'), inputs({}, { actors: ['Driver'], useCases: ['a', 'b', 'c'] })).done,
    ).toBe(true);
    const model: CodeModel = {
      types: [type('ParkingLot', ['park']), type('Floor'), type('Ticket'), type('Vehicle')],
      relations: [],
      diagnostics: [],
    };
    expect(checkStep(step('entities'), inputs({ model })).detail).toBe('Missing: ParkingSpot');
    expect(checkStep(step('behaviour'), inputs({ model })).missing).toEqual([
      'ParkingLot.unpark()',
      'ParkingSpot.canFit()',
    ]);
  });

  it('relationships accept a stronger kind (composition satisfies association), not a weaker one', () => {
    const rel = (
      from: string,
      to: string,
      kind: 'composition' | 'aggregation' | 'inheritance',
    ) => ({
      from: `parking.${from}`,
      to: `parking.${to}`,
      kind,
    });
    const model = (relations: CodeModel['relations']): CodeModel => ({
      types: [],
      relations,
      diagnostics: [],
    });
    const s = checkStep(
      step('relationships'),
      inputs({
        model: model([
          rel('ParkingLot', 'Floor', 'aggregation'),
          rel('Floor', 'ParkingSpot', 'composition'),
        ]),
      }),
    );
    expect(s.missing).toEqual(['ParkingLot composes Floor', 'Car extends Vehicle']);
  });

  it('tests-pass reads the last run and says when the code changed since', () => {
    const lastRun = {
      at: 't',
      outcome: 'ok' as const,
      results: [pass('ParkingLotTest.a()'), fail('ParkingLotHiddenTest.b()', true)],
      files: parkingLot.starter,
    };
    expect(checkStep(step('implement'), inputs({}, { lastRun }))).toMatchObject({
      done: true,
      detail: 'Visible tests: 1/1',
    });
    const changed = parkingLot.starter.map((f, i) =>
      i === 0 ? { ...f, content: `${f.content}// x` } : f,
    );
    expect(checkStep(step('concurrency'), inputs({ files: changed }, { lastRun }))).toMatchObject({
      done: false,
      detail: 'Visible tests: 1/1 · Hidden tests: 0/1 (code changed since)',
    });
  });
});

describe('rubric', () => {
  it('pending until tests run; clarified only before coding', () => {
    const s = scoreRubric(inputs({}, { clarified: 'after-coding' }));
    expect(s.tested).toBe(false);
    expect(s.items.map((i) => [i.id, i.status, i.points])).toEqual([
      ['functional', 'pending', 0],
      ['concurrency', 'pending', 0],
      ['new-vehicle-type', 'pending', 0],
      ['no-error-findings', 'pass', 15],
      ['strategy-pricing', 'fail', 0],
      ['clarified', 'fail', 0],
    ]);
    expect(s.total).toBe(15);
  });

  it('partial credit for hidden tests; error findings cost their points', () => {
    const lastRun = {
      at: 't',
      outcome: 'ok' as const,
      results: [
        pass('ParkingLotHiddenTest.a()', true),
        pass('ParkingLotHiddenTest.b()', true),
        pass('ParkingLotHiddenTest.c()', true),
        fail('ParkingLotHiddenTest.d()', true),
        fail('ParkingLotConcurrencyTest.e()', true),
      ],
      files: parkingLot.starter,
    };
    const s = scoreRubric(
      inputs(
        {
          findings: [
            {
              ruleId: 'rule.unsafe-singleton',
              severity: 'error',
              message: 'm',
              file: 'f',
              range,
              types: [],
            },
          ],
        },
        { lastRun, clarified: 'before-coding' },
      ),
    );
    const by = Object.fromEntries(s.items.map((i) => [i.id, i]));
    expect(by.functional).toMatchObject({ status: 'partial', points: 30, detail: '3/4 pass' });
    expect(by.concurrency).toMatchObject({ status: 'fail', points: 0 });
    expect(by['no-error-findings']).toMatchObject({
      status: 'fail',
      detail: '1 error(s): rule.unsafe-singleton',
    });
    expect(s.total).toBe(35);
  });
});
