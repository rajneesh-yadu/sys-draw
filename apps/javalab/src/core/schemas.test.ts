import { describe, expect, it } from 'vitest';
import { safeParseReadable } from '@repo/platform';
import {
  CodeBoardSchema,
  CodeModelSchema,
  CURRENT_SCHEMA_VERSION,
  DebugItemSchema,
  DiagramLayoutSchema,
  fixtures,
  LessonSchema,
  LldProblemSchema,
  migrateWorkspaceDoc,
  PatternSchema,
  QuizSchema,
  RendererSchema,
  RuleSchema,
  TestResultSchema,
  TraceSchema,
  type Step,
  type Trace,
} from './index';

const { counterTrace, parkingLotBoard, parkingLotLayout, parkingLotModel } = fixtures;

function errorsOf(schema: Parameters<typeof safeParseReadable>[0], input: unknown): string[] {
  const res = safeParseReadable(schema, input);
  if (res.ok) throw new Error('expected the input to be rejected');
  return res.errors;
}
const clone = <T>(x: T): T => structuredClone(x);

describe('fixtures parse', () => {
  it('parking-lot board, layout and code model', () => {
    expect(safeParseReadable(CodeBoardSchema, parkingLotBoard)).toEqual({
      ok: true,
      value: parkingLotBoard,
    });
    expect(safeParseReadable(DiagramLayoutSchema, parkingLotLayout).ok).toBe(true);
    expect(safeParseReadable(CodeModelSchema, parkingLotModel)).toEqual({
      ok: true,
      value: parkingLotModel,
    });
    expect(parkingLotBoard.files).toHaveLength(3);
  });

  it('40-step counter trace', () => {
    const res = safeParseReadable(TraceSchema, counterTrace);
    expect(res.ok ? [] : res.errors).toEqual([]);
    expect(counterTrace.steps).toHaveLength(40);
    expect(counterTrace.steps.filter((s) => s.snapshot).map((s) => s.i)).toEqual([0, 31]);
  });

  it('the trace survives a JSON round trip (trace.json files)', () => {
    const json = JSON.parse(JSON.stringify(counterTrace)) as unknown;
    expect(safeParseReadable(TraceSchema, json).ok).toBe(true);
  });
});

describe('code board', () => {
  it('rejects a bad lastTrace / lastTests with paths', () => {
    const errors = errorsOf(CodeBoardSchema, {
      ...parkingLotBoard,
      lastTrace: { id: 't1', source: 'live', outcome: 'ok', stepCount: -1, createdAt: 'x' },
      lastTests: [{ name: 'a', status: 'skipped', hidden: false, durationMs: 1 }],
    });
    expect(errors.some((e) => e.startsWith('lastTrace.source:'))).toBe(true);
    expect(errors.some((e) => e.startsWith('lastTrace.stepCount:'))).toBe(true);
    expect(errors.some((e) => e.startsWith('lastTests[0].status:'))).toBe(true);
  });

  it('practice and interview progress (J20) parse, with readable errors', () => {
    const board = {
      ...parkingLotBoard,
      mode: 'debug' as const,
      practice: {
        kind: 'debug' as const,
        id: 'debug.parking-npe',
        startedAt: '2026-11-07T00:00:00.000Z',
        answers: {},
        hints: 1,
      },
    };
    expect(safeParseReadable(CodeBoardSchema, board).ok).toBe(true);
    expect(
      errorsOf(CodeBoardSchema, {
        ...board,
        practice: { ...board.practice, kind: 'x', hints: -1 },
      }),
    ).toEqual([
      expect.stringMatching(/^practice\.kind:/),
      expect.stringMatching(/^practice\.hints:/),
    ]);
  });

  it('test results need a duration', () => {
    expect(errorsOf(TestResultSchema, { name: 'x', status: 'pass', hidden: true })).toEqual([
      expect.stringMatching(/^durationMs:/),
    ]);
  });
});

describe('code model', () => {
  it('reports duplicate types, dangling relations, bad ranges and multiplicity', () => {
    const model = clone(parkingLotModel);
    model.types.push(clone(model.types[0]!));
    model.relations.push({ from: 'parking.ParkingLot', to: 'parking.Ticket', kind: 'association' });
    model.relations[0]!.multiplicity = { to: 'many' };
    model.types[1]!.range = { startLine: 5, startColumn: 1, endLine: 4, endColumn: 1 };
    const errors = errorsOf(CodeModelSchema, model);
    expect(errors).toContain('types[3].fqn: Duplicate type "parking.ParkingLot"');
    expect(errors).toContain(
      'relations[3].to: Relation to "parking.Ticket" is not a type in this model',
    );
    expect(errors).toContain('relations[0].multiplicity.to: must be like "1", "0..1" or "1..*"');
    expect(errors).toContain('types[1].range: Range ends before it starts');
  });
});

describe('trace integrity', () => {
  const withSteps = (edit: (steps: Step[], t: Trace) => void): Trace => {
    const t = clone(counterTrace);
    edit(t.steps, t);
    return t;
  };

  it('step numbers and the first snapshot', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s) => {
        s[3]!.i = 7;
        delete s[0]!.snapshot;
      }),
    );
    expect(errors).toContain('steps[3].i: Step number is 7 but it is step 3');
    expect(errors).toContain('steps[0].snapshot: Step 0 must be a snapshot');
  });

  it('snapshot steps carry full state and diff steps no stacks', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s) => {
        delete s[31]!.stacks;
        s[5]!.stacks = [];
      }),
    );
    expect(errors).toContain('steps[31].stacks: A snapshot step needs "stacks"');
    expect(errors).toContain('steps[5].stacks: "stacks" is only allowed on snapshot steps');
  });

  it('dangling references, wrong keys and unknown threads', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s) => {
        s[5]!.frames![0]!.locals[1]!.value = { k: 'ref', id: '@99' };
        s[6]!.heapChanges!['@4']!.id = '@40';
        s[9]!.threadId = 2;
      }),
    );
    expect(errors).toContain(
      'steps[5].frames[0].locals[1].value: Refers to "@99", which is not on the heap',
    );
    expect(errors).toContain(
      'steps[6].heapChanges.@4.id: Heap object id "@40" does not match its key',
    );
    expect(errors).toContain('steps[9].threadId: Unknown thread 2');
  });

  it('removing an object that is still referenced', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s) => {
        s[12]!.heapChanges = { '@3': null };
      }),
    );
    expect(errors).toContain('steps[12].heapChanges.@3: Removes "@3" but "@2" still refers to it');
  });

  it('outcome, error, stdout and files', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s, t) => {
        t.outcome = 'exception';
        t.stdout = 'nope';
        t.mainClass = 'demo.App';
        s[2]!.file = 'demo/Other.java';
      }),
    );
    expect(errors).toContain('error: Outcome "exception" needs an "error"');
    expect(errors).toContain("stdout: Does not match the steps' stdoutAppend joined together");
    expect(errors).toContain('mainClass: Main class "demo.App" has no file "demo/App.java"');
    expect(errors).toContain('steps[2].file: File "demo/Other.java" is not in the trace\'s files');
  });

  it('caps the number of reported problems', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s) => s.forEach((step) => (step.i = step.i + 1))),
    );
    expect(errors.length).toBe(21);
    expect(errors.at(-1)).toBe('steps: …and 20 more problems');
  });

  it('lock events need a lock; returnValue only on return', () => {
    const errors = errorsOf(
      TraceSchema,
      withSteps((s) => {
        s[1]!.event = 'lock-acquire';
        s[5]!.returnValue = { k: 'null' };
      }),
    );
    expect(errors).toContain('steps[1].lock: A lock-acquire step needs "lock"');
    expect(errors).toContain('steps[5].returnValue: "returnValue" is only allowed on return steps');
  });
});

describe('registry entries', () => {
  const file = { path: 'demo/Main.java', content: 'class Main {}' };
  const quiz = {
    id: 'quiz.string-pool-01',
    kind: 'mcq',
    prompt: 'What prints?',
    options: ['true', 'false'],
    answer: 'true',
    explanation: 'Literals are interned.',
  } as const;
  const lesson = {
    id: 'lesson.core.string-pool',
    title: 'The String pool',
    track: 'core',
    level: 1,
    files: [file],
    trace: 'trace.json',
    narration: [{ step: 0, text: 'Start' }],
    predict: [quiz],
    interviewQs: ['Why are Strings immutable?'],
  } as const;

  it('valid lesson, quiz, pattern, rule, renderer, LLD problem', () => {
    expect(safeParseReadable(LessonSchema, lesson).ok).toBe(true);
    expect(safeParseReadable(QuizSchema, quiz).ok).toBe(true);
    expect(
      safeParseReadable(PatternSchema, {
        id: 'pattern.strategy',
        name: 'Strategy',
        category: 'behavioral',
        intent: 'Swap algorithms at run time.',
        problem: 'Fee rules change often.',
        roles: [{ name: 'Context', responsibility: 'Uses a strategy' }],
        structure: [file],
        example: [file],
        trace: 'trace.json',
        whenToUse: ['Several interchangeable algorithms'],
        whenNotToUse: ['Only one algorithm'],
        javaVariants: [{ name: 'Lambda', note: 'Functional interface', files: [] }],
        related: ['pattern.state', 'lesson.oop.polymorphism'],
        detect: 'rule.switch-on-type',
        interviewQs: ['Strategy vs State?'],
      }).ok,
    ).toBe(true);
    expect(
      safeParseReadable(RuleSchema, {
        id: 'rule.switch-on-type',
        title: 'Switch on type',
        severity: 'warn',
        principle: 'OCP',
        check: () => [],
        explain: 'Adding a type means editing this switch.',
        fixHint: 'Move the behaviour into the types.',
        suggestPattern: 'pattern.strategy',
      }).ok,
    ).toBe(true);
    expect(
      safeParseReadable(RendererSchema, {
        id: 'renderer.hashmap',
        matches: ['java.util.HashMap', 'java.util.HashSet'],
        component: 'HashMapRenderer',
        description: 'Buckets, chains and tree bins',
      }).ok,
    ).toBe(true);
    const res = safeParseReadable(LldProblemSchema, parkingProblem());
    expect(res.ok ? [] : res.errors).toEqual([]);
  });

  it('readable messages for bad registry entries', () => {
    expect(errorsOf(LessonSchema, { ...lesson, id: 'lesson.oop.string-pool' })).toEqual([
      'id: Id is in track "oop" but track is "core"',
    ]);
    expect(errorsOf(LessonSchema, { ...lesson, id: 'StringPool', files: [] })).toEqual([
      'id: must look like "lesson.collections.hashmap-internals"',
      'files: A lesson needs at least one file',
    ]);
    expect(errorsOf(QuizSchema, { ...quiz, answer: 'maybe' })).toEqual([
      'answer: Answer "maybe" is not one of the options',
    ]);
    expect(
      errorsOf(RuleSchema, {
        id: 'rule.x',
        title: 'X',
        severity: 'warn',
        explain: 'e',
        fixHint: 'f',
      }),
    ).toEqual(['check: check must be a function (model) => Finding[]']);
    expect(
      errorsOf(RendererSchema, { id: 'renderer.x', matches: [], component: 'X', description: 'd' }),
    ).toEqual(['matches: A renderer must match at least one class']);
  });

  it('LLD rubric weights, rubric checks and step order', () => {
    const p = parkingProblem();
    p.rubric[0]!.weight = 30;
    p.rubric[1]!.check = 'magic';
    p.steps.reverse();
    const errors = errorsOf(LldProblemSchema, p);
    expect(errors).toContain('rubric: Rubric weights add up to 90, not 100');
    expect(errors.some((e) => e.startsWith('rubric[1].check: must be "tests"'))).toBe(true);
    expect(errors).toContain(
      'steps: Steps must follow the order clarify → actors → entities → relationships → behaviour → patterns → implement → concurrency → extend',
    );
  });
});

describe('debug items (J20)', () => {
  const item = {
    id: 'debug.parking-npe',
    title: 'Unpark crashes',
    level: 1,
    bug: 'npe',
    topic: 'core',
    symptom: 'NullPointerException in unpark',
    files: [{ path: 'p/Lot.java', content: 'package p; class Lot {}' }],
    tests: [{ path: 'p/LotTest.java', content: 'package p; class LotTest {}' }],
    hints: ['Look at the map lookup'],
    explanation: 'get returns null for an unknown ticket.',
    solution: [{ path: 'p/Lot.java', content: 'package p; class Lot {}' }],
    related: ['lesson.core.stack-vs-heap'],
  };
  it('parses a complete item and names what is missing', () => {
    expect(safeParseReadable(DebugItemSchema, item).ok).toBe(true);
    const errors = errorsOf(DebugItemSchema, {
      ...item,
      id: 'npe',
      bug: 'typo',
      tests: [],
      hints: [],
    });
    expect(errors).toContain('id: must look like "debug.parking-npe"');
    expect(errors.some((e) => e.startsWith('bug:'))).toBe(true);
    expect(errors).toContain('tests: A debug item needs a fixing test');
    expect(errors).toContain('hints: A debug item needs at least one hint');
  });
});

describe('migrations', () => {
  it('v1 workspaces migrate to the current version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(4);
    const res = migrateWorkspaceDoc({
      schemaVersion: 1,
      settings: { defaultJavaVersion: 21 },
      projects: [],
    });
    expect(res.doc.schemaVersion).toBe(4);
    expect(res.applied).toEqual([
      'v1→v2: code boards remember their last trace and test results',
      'v2→v3: LLD problem boards remember their progress',
      'v3→v4: practice boards and interview attempts remember their progress',
    ]);
  });
});

function parkingProblem() {
  return {
    id: 'lld.parking-lot',
    title: 'Design a parking lot',
    level: 2 as const,
    tags: ['strategy', 'concurrency'],
    requirements: {
      functional: ['Park a vehicle', 'Unpark and pay'],
      nonFunctional: ['Thread-safe spot assignment'],
      outOfScope: ['Online booking'],
    },
    clarifyingQuestions: [{ q: 'How many floors?', defaultAnswer: '3' }],
    steps: [
      {
        id: 'clarify' as const,
        title: 'Clarify',
        instructions: 'Answer the questions',
        hints: [],
        check: { kind: 'clarified' as const },
      },
      {
        id: 'entities' as const,
        title: 'Entities',
        instructions: 'Add the classes',
        hints: ['Look for nouns'],
        check: { kind: 'types-exist' as const, types: ['ParkingLot', 'ParkingSpot'] },
      },
      {
        id: 'implement' as const,
        title: 'Implement',
        instructions: 'Make the tests pass',
        hints: [],
        check: { kind: 'tests-pass' as const, tests: 'visible' as const },
      },
    ],
    starter: fixtures.parkingLotFiles,
    tests: { visible: [], hidden: [] },
    rubric: [
      { id: 'functional', weight: 40, check: 'tests:hidden' },
      { id: 'concurrency', weight: 15, check: 'tests:concurrency' },
      { id: 'extend', weight: 15, check: 'followup-files:2:ev-charging' },
      { id: 'clean', weight: 15, check: 'rules:no-errors' },
      { id: 'pricing', weight: 10, check: 'pattern:strategy' },
      { id: 'clarified', weight: 5, check: 'clarified' },
    ],
    followUps: [
      {
        id: 'ev-charging',
        title: 'EV charging',
        prompt: 'Add EV charging spots',
        tests: [{ path: 'parking/EvTest.java', content: 'class EvTest {}' }],
      },
    ],
    referenceSolutions: [{ name: 'Strategy pricing', files: fixtures.parkingLotFiles, notes: '' }],
  };
}
