# JavaLab — Data model

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Core data model

These types are JavaLab's contract; J02 implements them as Zod schemas in `apps/javalab/src/core/schemas`. Workspace, Project and Link come from `packages/platform`.

```ts
// ---------- Saved board ----------
interface CodeBoard {
  id: string;
  projectId: string;
  kind: 'code';
  name: string;
  javaVersion: 17 | 21;
  files: SourceFile[]; // source of truth
  layout: Record<string, { x: number; y: number; collapsed?: boolean }>; // keyed by type FQN
  mode: ModeId;
  problemId?: string;
  lessonId?: string;
  breakpoints: { file: string; line: number }[];
  lastTrace?: TraceRef;
  lastTests?: TestResult[];
  snapshots: { id: string; label: string; at: string; files: SourceFile[] }[];
  problem?: ProblemProgress; // LLD problem boards only (J15, schema v3)
  practice?: Practice; // practice boards (J20, schema v4)
}
interface ProblemProgress {
  // everything a step check / the rubric needs besides code
  problemId: string;
  startedAt: string;
  answers: string[]; // one per clarifying question
  clarified?: 'before-coding' | 'after-coding';
  actors: string[];
  useCases: string[];
  currentStep: LldStepId;
  ticked: LldStepId[];
  hints: Partial<Record<LldStepId, number>>;
  followUps: { id: string; startedAt: string; snapshotId: string }[]; // snapshot = code just before
  lastRun?: {
    at: string;
    outcome: 'ok' | 'compile-error' | 'timeout';
    results: TestResult[];
    files: SourceFile[];
  }; // the code exactly as tested
}
interface SourceFile {
  path: string;
  content: string;
} // e.g. 'parking/ParkingLot.java'

// ---------- Parsed structure (derived, never saved) ----------
interface CodeModel {
  types: TypeModel[];
  relations: Relation[];
  diagnostics: Diagnostic[];
}
interface TypeModel {
  fqn: string;
  name: string;
  pkg: string;
  file: string;
  range: Range;
  kind: 'class' | 'abstract' | 'interface' | 'enum' | 'record' | 'sealed';
  modifiers: string[];
  typeParams: string[];
  annotations: string[];
  extends?: string;
  implements: string[];
  permits?: string[];
  fields: {
    name: string;
    type: string;
    visibility: Vis;
    static: boolean;
    final: boolean;
    range: Range;
  }[];
  methods: {
    name: string;
    params: { name: string; type: string }[];
    returns: string;
    visibility: Vis;
    static: boolean;
    abstract: boolean;
    override: boolean;
    calls: string[];
    instantiates: string[];
    range: Range;
  }[];
}
interface Relation {
  from: string;
  to: string;
  kind:
    'inheritance' | 'realization' | 'composition' | 'aggregation' | 'association' | 'dependency';
  label?: string;
  multiplicity?: { from?: string; to?: string }; // '1', '0..1', '1..*'
}

// ---------- Execution ----------
interface Trace {
  version: 1;
  source: 'runner' | 'recorded';
  files: SourceFile[];
  mainClass: string;
  steps: Step[]; // stored as diffs; player rebuilds full state
  stdout: string;
  stderr: string;
  outcome: 'ok' | 'exception' | 'timeout' | 'step-limit' | 'compile-error';
  error?: { type: string; message: string; file?: string; line?: number };
}
interface Step {
  i: number;
  threadId: number;
  file: string;
  line: number;
  event:
    | 'line'
    | 'call'
    | 'return'
    | 'exception'
    | 'thread-start'
    | 'thread-end'
    | 'lock-acquire'
    | 'lock-wait'
    | 'lock-release'
    | 'gc';
  frames?: Frame[]; // full on snapshot steps, else diff
  heapChanges?: Record<string, HeapObject | null>; // null = collected
  threads?: ThreadState[];
  stdoutAppend?: string;
  note?: string; // note: lesson narration
}
interface Frame {
  method: string;
  cls: string;
  line: number;
  locals: { name: string; type: string; value: Value }[];
  thisRef?: string;
}
type Value =
  | { k: 'prim'; type: string; v: string | number | boolean }
  | { k: 'ref'; id: string }
  | { k: 'null' };
interface HeapObject {
  id: string;
  cls: string;
  kind: 'object' | 'array' | 'string' | 'boxed' | 'lambda' | 'class-static';
  fields?: Record<string, Value>;
  elements?: Value[];
  text?: string;
  interned?: boolean;
  renderHint?: string; // e.g. 'java.util.HashMap' -> renderer registry
}
interface ThreadState {
  id: number;
  name: string;
  state: 'NEW' | 'RUNNABLE' | 'BLOCKED' | 'WAITING' | 'TIMED_WAITING' | 'TERMINATED';
  holds: string[];
  waitingOn?: string;
}
interface TestResult {
  name: string;
  status: 'pass' | 'fail' | 'error';
  message?: string;
  hidden: boolean;
  durationMs: number;
}

// ---------- Registry entries ----------
interface Lesson {
  id;
  title;
  track: 'core' | 'oop' | 'collections' | 'concurrency' | 'jvm' | 'modern';
  level: 1 | 2 | 3 | 4 | 5;
  files: SourceFile[];
  trace: string /* path to trace.json */;
  narration: { step: number; text: string }[];
  predict?: Quiz[];
  interviewQs: string[];
}
interface Pattern {
  id;
  name;
  category: 'creational' | 'structural' | 'behavioral' | 'microservice-java' | 'principle';
  intent;
  problem;
  roles: { name: string; responsibility: string }[];
  structure: SourceFile[]; // minimal code, diagram derived from it
  example: SourceFile[];
  trace: string;
  whenToUse: string[];
  whenNotToUse: string[];
  javaVariants: { name: string; note: string; files: SourceFile[] }[]; // e.g. enum singleton
  related: string[];
  detect?: RuleId;
  interviewQs: string[];
  refactor?: RefactorExercise; // J18; the completeness test requires one per pattern
}
interface RefactorExercise {
  // Refactor mode: turn working code into the pattern while keeping tests green
  title: string;
  prompt: string; // names the types the goal tests look for
  hints: string[];
  starter: SourceFile[]; // works, but without the pattern
  keepGreen: SourceFile[]; // JUnit: pass on the starter, must stay green
  goal: SourceFile[]; // JUnit (reflection): compile against the starter, ≥1 fails there
  checks: string[]; // 'rule.<id>' (no findings) or 'pattern:<slug>' (detected), on the solution
  solution: SourceFile[]; // passes keepGreen + goal + checks
}
interface LldProblem {
  id;
  title;
  level: 1 | 2 | 3 | 4 | 5;
  tags: string[];
  requirements: { functional: string[]; nonFunctional: string[]; outOfScope: string[] };
  clarifyingQuestions: { q: string; defaultAnswer: string; options?: string[] }[];
  actors?: string[];
  useCases?: string[]; // suggestions for step 2 (J15)
  steps: GuidedStep[];
  starter: SourceFile[];
  tests: { visible: SourceFile[]; hidden: SourceFile[]; concurrency?: SourceFile[] };
  rubric: { id: string; weight: number; check: RubricCheck }[];
  followUps: { id: string; title: string; prompt: string; tests: SourceFile[] }[]; // "add EV charging"
  referenceSolutions: {
    name: string;
    files: SourceFile[];
    notes: string;
    followUps?: { id: string; files: SourceFile[]; notes: string }[];
  }[];
} // added/replaced per follow-up
interface Rule {
  id;
  title;
  severity: 'info' | 'warn' | 'error';
  principle?: 'SRP' | 'OCP' | 'LSP' | 'ISP' | 'DIP' | 'encapsulation' | 'java' | 'oop';
  check(model: CodeModel): Finding[];
  explain: string;
  fixHint: string;
  suggestPattern?: string;
  fixtures?: { failing: SourceFile[]; passing: SourceFile[]; expect: string[] /* 'path:line' */ };
}
interface Finding {
  ruleId;
  severity;
  message;
  file;
  range: Range;
  types: string[];
  suggestPattern?: string;
}
interface Renderer {
  id;
  matches: string[] /* class names */;
  component: string;
  description: string;
}
interface Quiz {
  id;
  kind: 'predict-output' | 'mcq' | 'spot-the-bug';
  prompt;
  files?: SourceFile[];
  options?: string[];
  answer: string;
  explanation: string;
  trace?: string;
}
```

## Implementation notes (J01)

- J01 implements the saved `CodeBoard` subset needed to create and save boards
  (`src/core/schemas/board.ts`): `id, projectId, kind: 'code', name, javaVersion, files, mode,
problemId?, lessonId?, breakpoints, snapshots`. `lastTrace` / `lastTests` arrive with J02.
- `layout` is stored **beside** the board (workspace `layouts`, same storage row), not inside the
  `CodeBoard` object, so moving a diagram box never rewrites the source. Same shape as above.
- File paths must look like `pkg/sub/Name.java` (lower-case package folders); paths are unique.
- Workspace document: `{ schemaVersion: 1, settings: { defaultJavaVersion }, projects }`.
  Migrations live in `src/core/migrations.ts` (v0 → v1 so far).

## Implementation notes (J02)

Schemas live in `src/core/schemas/`: `source.ts` (SourceFile, FQN), `board.ts`, `workspace.ts`,
`code-model.ts`, `trace.ts`, `registry.ts`. Fixtures in `src/core/fixtures/` (exported as
`fixtures` from core): `parkingLotBoard` / `parkingLotLayout` / `parkingLotModel` and the 40-step
`counterTrace`. Where the spec left a type open, J02 decided:

- **Saved format v2.** `CodeBoard` gains optional `lastTrace: TraceRef` and `lastTests:
TestResult[]`. Migration v1→v2 converts nothing; it exists so an older JavaLab refuses a v2
  workspace instead of silently dropping those fields.
- **TraceRef** = `{ id, source, path?, outcome, stepCount, createdAt }`. The trace itself is not
  stored in the board row (`path` = recorded trace.json, otherwise `id` in a trace store, J10).
- **Range** = `{ startLine, startColumn, endLine, endColumn }`, 1-based (Monaco). **Visibility** =
  `public | protected | package | private`. **Diagnostic** = `{ file, range, severity:
error|warning|info, message, source: parser|compiler }`. Constructors are methods named after
  the type with `returns: ''`. Relation endpoints must be types in the same model.
- **Trace diff semantics** (the player and runner contract):
  - `snapshot: true` steps carry the full state: `threads`, `stacks: { threadId, frames }[]` (all
    threads) and `heapChanges` (the whole heap). Step 0 is a snapshot; there is one at least every
    500 steps (`TRACE_SNAPSHOT_INTERVAL`).
  - Other steps are diffs: `frames` = the complete new stack of `threadId`, top frame first;
    `heapChanges` = added/replaced objects, `null` = removed; `threads` = full new list. Absent =
    unchanged. `stacks` is only allowed on snapshots.
  - Unreachable objects stay on the heap (the player greys them); only `null` removes one.
  - New optional step fields: `returnValue` (return steps, for the sequence diagram) and `lock`
    (heap id, required on lock-* events).
  - `long` values beyond 2^53 may be sent as strings.
- **Trace validation** replays the steps once and reports, with paths: wrong step numbers,
  missing snapshots, unknown threads, references to objects not on the heap, removals of objects
  still referenced, files not in the trace, a main class without a file, missing `error` for
  `exception` / `compile-error`, steps on a compile error, and `stdout` that does not equal the
  joined `stdoutAppend`s. At most 20 problems are listed, then "…and N more problems".
- **Registry ids** are validated: `lesson.<track>.<slug>` (track must match `track`),
  `pattern.<slug>`, `lld.<slug>`, `rule.<slug>`, `renderer.<slug>`, `quiz.<slug>`.
- **GuidedStep** = `{ id: one of the nine LLD steps, title, instructions, hints, check }`; `check`
  is one of `clarified`, `use-cases`, `types-exist`, `relations-exist`, `methods-exist`,
  `no-findings`, `pattern-used`, `tests-pass`, `follow-ups` (J15: at least `min` started with
  passing tests), `manual`. Steps must follow the workflow order.
- **Rubric check** = `tests | tests:hidden | tests:concurrency | clarified | rules:no-errors |
followup-files:<n>[:<follow-up id>] | rule.<slug> | pattern:<slug>`; weights must add up to 100.
  Follow-up ids are slugs and must be unique; ids named by the rubric and by reference solutions
  must exist. A clarifying question's default must be one of its `options`.
- **Schema v3** (J15): `CodeBoard.problem` (ProblemProgress). Migration v2→v3 converts nothing,
  like v1→v2.
- **Finding** = `{ ruleId, severity, message, file, range, types, suggestPattern? }`; `Rule.check`
  is validated as a function. `Rule.principle` also allows `oop` (for inheritance-for-reuse,
  anemic-domain).
- Quiz: an `mcq` needs ≥ 2 options; when options exist the answer must be one of them.

## Body facts for review rules (J14)

The rules need a little more than signatures, so the parser adds two optional, derived fields
(never saved, like the rest of the CodeModel):

- `FieldModel.volatile?: true` for `volatile` fields.
- `MethodModel.body?: BodyModel` for every method/constructor with a body (absent for abstract
  and interface methods):

```ts
interface BodyModel {
  statements: number; // top-level statements (0 = empty)
  trivial: boolean; // empty, `return;`, `return <literal|null>;` or a single throw
  throwsUnsupported: boolean; // throws new UnsupportedOperationException
  synchronized: boolean; // declared synchronized
  lockBlocks: number; // synchronized (…) { } blocks inside
  uses: string[];
  writes: string[]; // own fields (f, this.f, Owner.f); writes = =, +=, ++, f.add(…)…
  returnsFields: string[]; // `return f;`
  lazyInit: string[]; // fields assigned inside `if (f == null)`
  switches: { selector; labels: string[]; patterns: string[]; range }[];
  typeTests: { subject; kind: 'instanceof' | 'equals'; tests: string[]; range }[]; // if/else-if chains ≥ 2
  catches: { types: string[]; empty: boolean; rethrows: boolean; range }[];
}
```

## Practice, interview and debug items (J20, schema v4)

```ts
interface CodeBoard {
  // …
  practice?: Practice; // Learn / Predict / Debug / Refactor boards
}
interface Practice {
  kind: 'lesson' | 'pattern' | 'quiz' | 'debug' | 'refactor'; // refactor: id = the pattern
  id: string;
  startedAt: string;
  answers: Record<string, string[]>; // quiz id → options chosen, in order (first = first try)
  furthestStep?: number; // Learn: furthest trace step reached
  hints: number; // Debug / Refactor hints revealed
  lastRun?: { at; outcome: 'ok' | 'compile-error' | 'timeout'; results: TestResult[]; files };
  completedAt?: string; // first time the success condition held
}
interface ProblemProgress {
  // …
  interview?: {
    startedAt: string;
    durationMs: number;
    schedule: { id: string; atMs: number }[]; // follow-up arrival times
    finishedAt?: string;
    score?: number; // rubric total at the finish
  };
}
interface DebugItem {
  id: `debug.${string}`; title; level: 1..5;
  bug: 'npe' | 'equals-hashcode' | 'concurrent-modification' | 'deadlock' | 'memory-leak'
     | 'wrong-pattern' | 'race-condition' | 'string-identity' | 'integer-cache' | 'mutable-key';
  topic: TopicId; // lesson track | 'patterns' | 'lld'
  symptom: string; files: SourceFile[]; tests: SourceFile[]; hints: string[];
  explanation: string; solution: SourceFile[]; related: RegistryId[];
}
```

- **Schema v4** (J20): migration v3→v4 converts nothing (both fields optional); the bump keeps
  older JavaLabs from dropping them.
- `TOPIC_IDS` = the six lesson tracks + `patterns` + `lld` (weak topics on the Progress page).
- `RegistryIdSchema` accepts `debug.*` ids.
- Progress attempts (platform, not the workspace file): `subjectKind` is now
  `problem | lesson | pattern | quiz | debug` (`SUBJECT_KINDS`); old progress files still parse.

## Question bank and practice sets (J21, still schema v4)

- `Quiz.lesson?: LessonId`: the lesson that explains the answer. Stand-alone (bank) quizzes link
  one whenever that lesson exists; lesson predict quizzes leave it out (their lesson owns them).
- `Quiz.topic?: LessonTrack`: the track, for bank quizzes whose lesson is not written yet. When
  both are set they must agree (schema error otherwise).
- `Practice.set?: PracticeSet` (`{ topic: LessonTrack | 'all', ids, results }`): a random
  practice set walked by Predict; `results` maps each answered quiz id to "right first time".
  Optional, so v4 boards parse unchanged and no migration was needed.
- Note: `nonEmpty` trims, so a quiz `answer` must not end in a space (options are not trimmed);
  bank outputs never do.
