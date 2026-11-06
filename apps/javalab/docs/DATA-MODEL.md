# JavaLab — Data model

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Core data model

These types are JavaLab's contract; J02 implements them as Zod schemas in `apps/javalab/src/core/schemas`. Workspace, Project and Link come from `packages/platform`.

```ts
// ---------- Saved board ----------
interface CodeBoard {
  id: string; projectId: string; kind: 'code'; name: string;
  javaVersion: 17 | 21;
  files: SourceFile[];                         // source of truth
  layout: Record<string, { x: number; y: number; collapsed?: boolean }>;  // keyed by type FQN
  mode: ModeId; problemId?: string; lessonId?: string;
  breakpoints: { file: string; line: number }[];
  lastTrace?: TraceRef; lastTests?: TestResult[];
  snapshots: { id: string; label: string; at: string; files: SourceFile[] }[];
}
interface SourceFile { path: string; content: string }   // e.g. 'parking/ParkingLot.java'

// ---------- Parsed structure (derived, never saved) ----------
interface CodeModel { types: TypeModel[]; relations: Relation[]; diagnostics: Diagnostic[] }
interface TypeModel {
  fqn: string; name: string; pkg: string; file: string; range: Range;
  kind: 'class' | 'abstract' | 'interface' | 'enum' | 'record' | 'sealed';
  modifiers: string[]; typeParams: string[]; annotations: string[];
  extends?: string; implements: string[]; permits?: string[];
  fields: { name: string; type: string; visibility: Vis; static: boolean; final: boolean; range: Range }[];
  methods: { name: string; params: { name: string; type: string }[]; returns: string;
             visibility: Vis; static: boolean; abstract: boolean; override: boolean;
             calls: string[]; instantiates: string[]; range: Range }[];
}
interface Relation {
  from: string; to: string;
  kind: 'inheritance' | 'realization' | 'composition' | 'aggregation' | 'association' | 'dependency';
  label?: string; multiplicity?: { from?: string; to?: string };   // '1', '0..1', '1..*'
}

// ---------- Execution ----------
interface Trace {
  version: 1; source: 'runner' | 'recorded';
  files: SourceFile[]; mainClass: string;
  steps: Step[];                 // stored as diffs; player rebuilds full state
  stdout: string; stderr: string;
  outcome: 'ok' | 'exception' | 'timeout' | 'step-limit' | 'compile-error';
  error?: { type: string; message: string; file?: string; line?: number };
}
interface Step {
  i: number; threadId: number; file: string; line: number;
  event: 'line' | 'call' | 'return' | 'exception' | 'thread-start' | 'thread-end'
       | 'lock-acquire' | 'lock-wait' | 'lock-release' | 'gc';
  frames?: Frame[];                       // full on snapshot steps, else diff
  heapChanges?: Record<string, HeapObject | null>;   // null = collected
  threads?: ThreadState[]; stdoutAppend?: string; note?: string;   // note: lesson narration
}
interface Frame { method: string; cls: string; line: number;
                  locals: { name: string; type: string; value: Value }[]; thisRef?: string }
type Value = { k: 'prim'; type: string; v: string | number | boolean }
           | { k: 'ref'; id: string } | { k: 'null' };
interface HeapObject {
  id: string; cls: string;
  kind: 'object' | 'array' | 'string' | 'boxed' | 'lambda' | 'class-static';
  fields?: Record<string, Value>; elements?: Value[]; text?: string; interned?: boolean;
  renderHint?: string;          // e.g. 'java.util.HashMap' -> renderer registry
}
interface ThreadState { id: number; name: string;
  state: 'NEW' | 'RUNNABLE' | 'BLOCKED' | 'WAITING' | 'TIMED_WAITING' | 'TERMINATED';
  holds: string[]; waitingOn?: string }
interface TestResult { name: string; status: 'pass' | 'fail' | 'error'; message?: string;
                       hidden: boolean; durationMs: number }

// ---------- Registry entries ----------
interface Lesson { id; title; track: 'core' | 'oop' | 'collections' | 'concurrency' | 'jvm' | 'modern';
  level: 1|2|3|4|5; files: SourceFile[]; trace: string /* path to trace.json */;
  narration: { step: number; text: string }[]; predict?: Quiz[]; interviewQs: string[] }
interface Pattern { id; name; category: 'creational' | 'structural' | 'behavioral' | 'microservice-java' | 'principle';
  intent; problem; roles: { name: string; responsibility: string }[];
  structure: SourceFile[];      // minimal code, diagram derived from it
  example: SourceFile[]; trace: string; whenToUse: string[]; whenNotToUse: string[];
  javaVariants: { name: string; note: string; files: SourceFile[] }[];   // e.g. enum singleton
  related: string[]; detect?: RuleId; interviewQs: string[] }
interface LldProblem { id; title; level: 1|2|3|4|5; tags: string[];
  requirements: { functional: string[]; nonFunctional: string[]; outOfScope: string[] };
  clarifyingQuestions: { q: string; defaultAnswer: string }[];
  steps: GuidedStep[]; starter: SourceFile[];
  tests: { visible: SourceFile[]; hidden: SourceFile[] };
  rubric: { id: string; weight: number; check: 'tests' | RuleId | 'pattern:' + string }[];
  followUps: { prompt: string; tests: SourceFile[] }[];      // "add EV charging"
  referenceSolutions: { name: string; files: SourceFile[]; notes: string }[] }
interface Rule { id; title; severity: 'info' | 'warn' | 'error'; principle?: 'SRP'|'OCP'|'LSP'|'ISP'|'DIP'|'encapsulation'|'java';
  check(model: CodeModel): Finding[]; explain: string; fixHint: string; suggestPattern?: string }
interface Renderer { id; matches: string[] /* class names */; component: string; description: string }
interface Quiz { id; kind: 'predict-output' | 'mcq' | 'spot-the-bug'; prompt; files?: SourceFile[];
  options?: string[]; answer: string; explanation: string; trace?: string }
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
