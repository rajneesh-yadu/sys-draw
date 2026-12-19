# JavaLab — Java, OOP, LLD & Patterns Illustrator: Product Spec & Session Prompts

Nov 6, 2026 · @Rajneesh

## How to use this doc

JavaLab is built the same way as SysDraw: one session per task prompt, the repo is the memory, and every session ends with a handoff note. The one new step is a single session (M01) that moves SysDraw into a shared monorepo so both apps can reuse the same platform and link to each other.

**Session order**

1. **M01** — move SysDraw into the monorepo and extract the shared platform (no behaviour change).
2. **J01–J21** — build JavaLab (section 13).
3. **M02–M04** — SysDraw microservices pack. Can run any time after M01, in parallel with JavaLab.
4. **B01–B02** — the bridge that links the two apps. Needs J07 and M01 done.

**Files to add before M01**

```
sysdraw/                     (your existing repo, renamed later by M01 if you like)
├── CLAUDE.md                ← short root Context Pack (below)
└── docs/
    └── JAVALAB-SPEC.md      ← this doc exported as Markdown
```

After M01, each app gets its own `CLAUDE.md` in its folder (`apps/javalab/CLAUDE.md`). Claude Code reads the root file plus the one in the folder it works in, so a JavaLab session never loads SysDraw context.

**Root Context Pack (`CLAUDE.md`, keep under 40 lines)**

```markdown
Monorepo with two learning apps on one shared platform:
- apps/sysdraw  — system design (HLD) simulator. Docs: apps/sysdraw/docs/
- apps/javalab  — Java, OOP, design patterns and LLD illustrator. Docs: apps/javalab/docs/
- apps/host     — thin shell that mounts both apps at /sysdraw and /javalab (same origin)
- packages/platform — shared: registry kit, workspace/tabs, persistence, modes,
  problems, ui kit, cross-app links. Docs: packages/platform/README.md
- runner/       — local Java 21 service that compiles, runs and traces Java code.

Rules:
- Read /CLAUDE.md of the app you're working in for context,
- Do ONLY the task given. Read docs/PROGRESS.md of the app you're working in, then only
  the folders the task lists. Never read the other app unless the task says so.
- Apps import platform only via packages/platform/src/index.ts. Apps never import each other.
- Everything is data-driven (registry entries validated by Zod).
- TypeScript strict; tests with Vitest; keep `pnpm -r test` and `pnpm -r build` green.
- Run tests with --reporter=dot and only show failures.
- End by appending a handoff note to the app's docs/PROGRESS.md and listing touched files.
```

**JavaLab Context Pack (`apps/javalab/CLAUDE.md`, created in J01)**

```markdown
JavaLab teaches Java (21), OOP, design patterns and low-level design (LLD) visually.
The user writes or loads Java code; JavaLab shows a UML class diagram synced with the code,
steps through execution showing stack, heap, threads and collections, reviews the design
(SOLID, patterns) and runs JUnit tests for LLD problems like "design a parking lot".

Non-negotiables (details in apps/javalab/docs/ARCHITECTURE.md):
- Source code is the single source of truth; the class diagram is a view of the parsed
  CodeModel. Diagram edits become code edits.
- All execution visuals read one Trace format. Traces come from the local runner
  (runner/) or from recorded trace.json files shipped with lessons. The UI never cares which.
- Lessons, patterns, LLD problems, rules, quizzes and visual renderers are registry entries.
- If the runner is offline, everything except "run my own code" still works.
```

## Product vision

JavaLab makes Java visible: you write or open code, and it shows the classes as UML, the objects in memory, every method call, and whether your design would pass a low-level design (LLD) interview such as "design a car parking lot in OOP".

**Target user:** an engineer preparing for Java and LLD interview rounds who wants to understand *why* code behaves as it does, not just memorise answers.

**Core principles**

1. **Code is the truth.** The class diagram, sequence diagram and memory view are all views of the code or its trace. Editing the diagram edits the code.
2. **One trace format.** Everything that moves on screen (stack, heap, threads, collections, sequence diagram) is replayed from a `Trace`. Recorded and live traces look identical.
3. **Data over code.** Lessons, patterns, LLD problems, review rules, quizzes and visual renderers are registry files, exactly like SysDraw components.
4. **Predict, then see.** Wherever possible, the user guesses first (the output, the next object state, which class should own a method), then the trace confirms or corrects them.
5. **Interview-shaped.** Every topic ends in what an interviewer asks: a follow-up question, an extension ("now add EV charging"), or a trade-off to defend.
6. **Local-first.** Works offline in the browser; only running your own code needs the local runner on your Mac.

**Glossary**

| Term | Meaning |
| --- | --- |
| Code board | One tab in JavaLab: a set of Java source files, their diagram layout, traces and test results |
| CodeModel | The parsed structure of the code: types, fields, methods, relationships |
| Trace | The recorded execution: an ordered list of steps with stack frames, heap objects, threads and output |
| Runner | Small Java 21 program on localhost that compiles, runs, traces and tests code |
| Lesson | A short concept unit (e.g. "HashMap internals") with code, a recorded trace, narration and a quiz |
| Pattern | A design pattern entry: intent, roles, structure, sequence, Java code, trace, when not to use |
| LLD problem | A design exercise (parking lot, elevator) with requirements, starter code, JUnit tests and a rubric |
| Rule | A static design check on the CodeModel (e.g. "switch on type violates Open/Closed") |
| Renderer | A registry entry that draws a specific class specially (HashMap as buckets, not as raw fields) |
| Link | A saved connection from a SysDraw node to a JavaLab code board |

## Feature requirements

Twelve features, each with the module that owns it and a check that proves it works. Session prompts refer to these IDs.

| ID | Feature | Owning module | Acceptance check |
| --- | --- | --- | --- |
| J-F1 | Multi-file Java editor with syntax highlighting, errors and formatting | `editor` | Open a 5-file project, rename a class, see the error until all references are fixed |
| J-F2 | UML class diagram synced both ways with code: classes, interfaces, enums, records, abstract classes, fields, methods, visibility, and all six relationship types with multiplicity | `model`, `diagram` | Add a field `List<Spot> spots` in code: a composition line with `1..*` appears. Draw an "implements" line in the diagram: the code updates |
| J-F3 | Step-through execution: step over/into/out/back, timeline scrubber, breakpoints | `trace`, `player` | Step back 10 steps and the memory view matches exactly what it showed before |
| J-F4 | Memory view: stack frames, heap objects with reference arrows, String pool, static fields, null, garbage-collectable objects greyed out | `views/memory` | `a = b` shows two arrows to one object; reassigning `b` greys out the orphaned object |
| J-F5 | Sequence diagram generated from a trace | `views/sequence` | Running the parking lot "park car" test draws Client → ParkingLot → Floor → Spot calls in order |
| J-F6 | Collection internals: HashMap buckets and treeification, ArrayList capacity growth, LinkedList nodes, TreeMap red-black tree, ArrayDeque ring, ConcurrentHashMap bins | `renderers` | Inserting colliding keys shows them in one bucket; the 9th collision shows treeification (when the table is large enough) |
| J-F7 | Concurrency view: thread lanes, states, lock ownership, waiting, deadlock cycle highlight, `volatile`/happens-before lessons | `views/threads` | The classic two-lock deadlock example shows a red cycle between two threads |
| J-F8 | Run your own code via the local runner, with time/step/memory limits; recorded traces when offline | `runner`, `trace` | Kill the runner: lessons still play; "Run" shows a clear "start the runner" message |
| J-F9 | Design review: SOLID and OOP rules, pattern detection, findings that jump to code | `rules` | A `switch` on vehicle type in the fee calculator raises an Open/Closed finding with a suggested Strategy refactor |
| J-F10 | Learning content: core Java and OOP lessons, 23 GoF patterns, Java-side microservice patterns, Java interview questions (predict the output) | `registry/*` | Every pattern entry has structure diagram, sequence, code, trace and "when not to use" |
| J-F11 | LLD problems with guided steps, starter code, visible and hidden JUnit tests, extension follow-ups and a rubric | `problems`, `runner` | "Design a parking lot" can be completed from blank to passing all hidden tests |
| J-F12 | Link with SysDraw: open a service's class design from SysDraw, with generated skeleton and a way back | `platform/links`, bridge | Double-click "Orders API" in SysDraw: JavaLab opens a board with `OrderController`, `OrderService`, `OrderRepository`, `PaymentsClient` |
| J-F13 | Adjustable workspace: left and right docks collapse to a SysDraw-style icon rail at their own edge; the bottom drawer hides/shows from an icon and resizes by dragging its top edge; Coding and Workflow panes resize; drawer tabs reorder by dragging; all layout actions have keyboard shortcuts | `app/shell` | Collapse either dock to its rail and reopen it, hide/show the drawer, resize and restore Coding/Workflow, reorder Memory/Sequence, and do the same from the keyboard; layout is retained when reopening the board |

**Non-functional**

- Parsing and diagram update within 300 ms of typing for 2,000 lines of code.
- The trace player handles 50,000 steps smoothly (steps stored as diffs, with periodic full snapshots).
- The runner only listens on 127.0.0.1, runs each program in a separate JVM in a temp folder, and kills runs after 10 s by default (see Safety in section 6).
- Same versioned save format and migrations as SysDraw.

## Architecture

JavaLab is a second app in the same monorepo as SysDraw: both mount in one host page, share `packages/platform`, and never import each other; only JavaLab calls the local Java runner.

&#91;embedded content: Monorepo architecture · host, 2 apps, platform, runner\]

Everything inside the dashed box runs in the browser and works offline. The runner is optional: without it, lessons and recorded traces still play.

**JavaLab modules** (each a folder under `apps/javalab/src` with `index.ts` and a short README)

| Module | Owns | Depends on |
| --- | --- | --- |
| `core` | Zod schemas and types (section 5), migrations | platform |
| `registry` | Lessons, patterns, LLD problems, rules, renderers, quizzes | core, platform |
| `editor` | Monaco editor, file tree, markers, step highlight | core, platform |
| `model` | Java parser worker → CodeModel; code generator for diagram edits | core |
| `diagram` | UML class and object diagrams on React Flow | model, platform |
| `trace` | Trace player: state rebuild, stepping, breakpoints | core |
| `views` | Memory, sequence, threads, collections, bytecode, console | trace, registry |
| `runner-client` | Calls the runner; status; recording script | core |
| `rules` | Rule engine, pattern detection, findings | model, registry |
| `problems` | LLD steps, tests, rubric, reference comparison | registry, runner-client, rules |
| `modes` | Learn, Sandbox, Guided LLD, Interview, Debug, Predict, Refactor | platform, all above via index.ts |

**Monorepo layout**

```
repo/
  apps/
    host/          mounts apps at /sysdraw and /javalab (same origin)
    sysdraw/       existing app, unchanged behaviour; its own CLAUDE.md and docs/
    javalab/       new app; its own CLAUDE.md and docs/
  packages/
    platform/      registry kit, workspace, persistence, modes, problems, progress, ui, links
  runner/          Java 21 Maven project (pom.xml, src/main/java, src/test/java, start.sh)
  CLAUDE.md        root Context Pack (short)
```

## Connecting SysDraw and JavaLab

The two apps stay separate code, but are served from one origin and share one storage database, so a SysDraw node can open, create and remember its JavaLab design with a simple route change.

**Why same origin matters.** Browser storage (IndexedDB) is per origin. If SysDraw ran on `localhost:5173` and JavaLab on `localhost:5174`, neither could see the other's boards. A thin host app mounts both at `/sysdraw` and `/javalab` on one origin, so both read and write the same workspace.

**How it works, step by step**

1. The workspace (in `packages/platform`) holds boards of two kinds: `kind: 'system'` (SysDraw) and `kind: 'code'` (JavaLab), plus a list of `Link` records.
2. In SysDraw, compute nodes (App Server, Kubernetes service, Serverless function, any custom service) get an **Open class design** action on double-click and in the context menu.
3. If no link exists, SysDraw calls `platform.links.createCodeBoardFor(node, context)`. The bridge's **seed generator** turns the node and its edges into a starter Java project (mapping table below), saves it as a code board, and saves the `Link`.
4. The host router navigates to `/javalab/board/<id>?from=sysdraw:<boardId>:<nodeId>`.
5. JavaLab shows a breadcrumb **← Orders API in "Shop design"**; clicking it returns to SysDraw with that node selected.
6. Later (B02), JavaLab reports a short summary back to the link: endpoints, outbound dependencies, patterns used. SysDraw shows a **design drift** warning when they disagree with the node's edges (for example the code calls `InventoryClient` but there's no edge to Inventory).

**What the seed generator creates**

| In SysDraw | Generated in JavaLab |
| --- | --- |
| The service node "Orders API" | Package `orders` with hexagonal layout: `api/`, `domain/`, `ports/`, `adapters/` |
| Flows that pass through the node (e.g. "Place order" write, "Get order" read) | `OrderController` with one method per flow; request/response records |
| The node itself | `OrderService` (use cases) and an `Order` entity stub |
| Edge to a SQL/NoSQL database | `OrderRepository` port interface + adapter stub |
| Edge to Redis / cache | `OrderCache` port + cache-aside usage in the service |
| Sync HTTP/gRPC edge to another service | `PaymentsClient` port + adapter, wrapped by a `CircuitBreaker` if the edge has retries/timeouts set |
| Async edge to Kafka/queue | `OrderEventPublisher` port + outbox table stub if the outbox pattern is on |
| Saga orchestrator node (from M02) | `PlaceOrderSaga` class with step and compensation methods |

**Shared platform contract** (in `packages/platform/src/links`)

```ts
interface Link {
  id: string;
  from: { app: 'sysdraw'; boardId: string; nodeId: string };
  to:   { app: 'javalab'; boardId: string };
  createdAt: string;
  summary?: { endpoints: string[]; dependsOn: string[]; patterns: string[]; updatedAt: string };
}
interface SeedInput {       // what SysDraw hands over; no SysDraw types leak into JavaLab
  serviceName: string;
  flows: { name: string; op: 'read' | 'write' }[];
  dependencies: { name: string; kind: 'sql' | 'nosql' | 'cache' | 'http' | 'grpc' | 'queue';
                  resilience?: { retries?: number; timeoutMs?: number; circuitBreaker?: boolean } }[];
  patterns: string[];       // e.g. 'outbox', 'saga-orchestrator'
}
```

SysDraw only builds a `SeedInput`; JavaLab only reads one. Neither app imports the other, which keeps sessions small and independent.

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

## Execution and trace engine

Two sources produce the same `Trace`: recorded traces shipped with lessons (always available) and the local runner (for your own code). Recorded traces are made by the runner itself, so they are real executions, not hand-drawn.

**Source 1 — Recorded traces**

- Each lesson, pattern and quiz folder contains its Java files plus a `trace.json`.
- A script `pnpm javalab:record <folder>` sends the files to the runner and saves the trace. Content sessions run it once and commit the JSON.
- Narration is attached by step number in the registry entry, not in the trace, so text can change without re-recording.

**Source 2 — The local runner (`runner/`)**

A small Java 21 Maven project that you start with `./runner/start.sh` (or `pnpm runner`). It listens only on `127.0.0.1:7071`.

| Endpoint | Does |
| --- | --- |
| `GET /health` | Version, JDK version, ready flag (UI shows a green/grey "Runner" dot) |
| `POST /compile` | Compiles files in memory with `javax.tools.JavaCompiler`; returns diagnostics with file/line/column |
| `POST /trace` | Compiles, launches a separate JVM with the debug agent, attaches with JDI, records steps, returns a `Trace` |
| `POST /test` | Compiles code + JUnit 5 tests, runs them with the JUnit Platform launcher, returns `TestResult[]` (and optionally a trace of one failing test) |
| `POST /bytecode` | Returns `javap -c -v` output per class for the bytecode view |

**How `/trace` records a run**

1. Write files to a fresh temp directory, compile, stop with `compile-error` if needed.
2. Launch the target JVM with JDWP (`-agentlib:jdwp=...,suspend=y`) and small heap limits.
3. Attach via JDI; request step, method entry/exit, exception, thread start/death and monitor contention events, **filtered to user classes** so JDK internals don't flood the trace.
4. At each step, read the current thread's frames and locals, then walk objects reachable from locals and statics (depth and count limits). JDK objects are summarised unless a renderer asks for internals (e.g. `HashMap.table` for the HashMap renderer).
5. Store steps as diffs against the previous step, with a full snapshot every 500 steps for fast seeking.
6. Mark objects no longer reachable from any frame or static as **collectable** (greyed out). This is a teaching view of reachability, not the JVM's real GC timing; the UI says so.
7. Stop on finish, exception, timeout (default 10 s), step limit (default 50,000) or output limit (1 MB).

**Safety.** The runner is meant for your own code on your own Mac. It runs each program in a separate JVM, in a temp directory deleted afterwards, with time, memory and output limits, and refuses connections from anything but localhost. It does not fully sandbox malicious code, so don't paste untrusted code into it.

**Player (browser).** Rebuilds full state at any step from the nearest snapshot plus diffs, supports step back, run to breakpoint, run to next call of a method, and jump to any step from the timeline. All views (memory, sequence, threads, collections, console) subscribe to the current step.

## Views and visualizers

The screen keeps SysDraw's layout (projects | palette | centre | inspector | bottom drawer), but the centre becomes a split of code and pictures that stay in sync.

| View | Shows | Synced with |
| --- | --- | --- |
| Code editor | Multi-file Java with tabs, errors, current-step highlight, breakpoints | CodeModel, Trace step |
| Class diagram | UML boxes (name, fields, methods with + - # \~ visibility), stereotypes («interface», «abstract», «enum», «record»), six relationship arrows with multiplicity; package grouping; collapse/expand | CodeModel (live), layout (saved) |
| Object diagram | Live objects at the current step as UML object boxes (`spot1 : Spot`) with links | Trace step |
| Memory view | Left: stack frames per thread with locals. Right: heap objects with arrows. Separate bands for String pool and static fields; collectable objects greyed | Trace step |
| Sequence diagram | Lifelines per object, call and return arrows, self-calls, exceptions; generated from call/return events | Trace (whole run, current step marked) |
| Threads view | One lane per thread over time, coloured by state; lock icons for held/waited monitors; deadlock cycle in red | Trace |
| Collections view | Renderer per class: HashMap buckets and tree bins, ArrayList backing array with capacity, LinkedList nodes, TreeMap red-black tree, PriorityQueue heap, ArrayDeque ring | Trace step |
| Bytecode view | `javap` output per method with the current line's instructions highlighted | Runner `/bytecode` |
| Tests panel | Visible and hidden test results, failure message, "trace this test" button | Runner `/test` |
| Findings panel | Rule findings with jump-to-code and suggested pattern | CodeModel |
| Pattern overlay | Colours classes by the pattern role they play (e.g. Context, Strategy, ConcreteStrategy) | Pattern detection |
| Console | stdout/stderr up to the current step | Trace step |

**Interaction rules**

- Clicking anything (a box, an object, an arrow, a lifeline) highlights its code; clicking code highlights its diagram element.
- Diagram edits (add class, field, method, relationship; rename; change visibility) are turned into code edits by a code generator, then re-parsed. Each is one undoable command.
- Layout is the only diagram data that is saved; everything else is re-derived from code.
- JVM concepts that can't be traced line by line (class loading, JIT, GC generations, memory areas) are taught as authored animations in lessons, clearly labelled as illustrations.

## Curriculum

Content ships as registry entries in five tracks plus patterns and LLD problems; each item is one folder, so content sessions can add them a batch at a time.

**Core Java and OOP lessons**

| Track | Lessons (each with code, trace, narration, predict-the-output quiz) |
| --- | --- |
| Core | Primitives vs references, stack vs heap, pass-by-value (incl. references), String immutability and the String pool, `==` vs `equals`, autoboxing and the Integer cache, `static` vs instance, `final`, initialization order, exceptions and `finally`, checked vs unchecked |
| OOP | Classes and objects, encapsulation, inheritance and constructor chaining, polymorphism (overloading vs overriding, dynamic dispatch), abstraction (abstract class vs interface, default methods), composition over inheritance, `equals`/`hashCode`/`compareTo` contracts, immutability, inner/anonymous/static nested classes, SOLID (one lesson per principle with a before/after refactor) |
| Collections | ArrayList vs LinkedList, HashMap internals (hashing, buckets, resize, treeify), HashSet, LinkedHashMap and LRU, TreeMap, PriorityQueue, ArrayDeque, fail-fast iterators and ConcurrentModificationException, Comparable vs Comparator, generics and type erasure, wildcards (PECS) |
| Concurrency | Threads and states, `synchronized` and monitors, race conditions, `volatile` and visibility, happens-before, deadlock and lock ordering, `wait`/`notify`, ReentrantLock and conditions, ExecutorService, CompletableFuture, ConcurrentHashMap, atomics, virtual threads (Java 21), producer-consumer |
| JVM | Memory areas, class loading and initialization, GC basics and generations, JIT, bytecode basics, memory leaks (static collections, listeners) |
| Modern Java | Lambdas and functional interfaces, streams (lazy evaluation shown in the trace), Optional, records, sealed classes, switch and pattern matching, text blocks |

**Design patterns**

- **Creational (5):** Singleton (incl. thread-safe, Bill Pugh holder, enum variants), Factory Method, Abstract Factory, Builder, Prototype.
- **Structural (7):** Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy.
- **Behavioral (11):** Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor, Interpreter.
- **Principles and app-level:** SOLID, DRY/KISS/YAGNI, dependency injection (build a tiny DI container), Repository, DTO and mapper, Null Object, Specification, MVC, layered vs hexagonal (ports and adapters).
- **Microservice patterns, Java side:** circuit breaker, retry with exponential backoff and jitter, bulkhead, rate limiter (token bucket), idempotency key, transactional outbox, saga orchestrator with compensations, event publisher/consumer, CQRS command and query handlers, API client with timeout, health check, cache-aside. Each is implemented from scratch in plain Java first, then mapped to its Spring / Resilience4j equivalent in a note. The architecture-level view of the same patterns lives in SysDraw (M02).

**LLD problems (initial set)**

| Problem | Level | Patterns it naturally uses |
| --- | --- | --- |
| Parking lot | 2 | Strategy (pricing), Factory (spots/vehicles), Singleton (debate), Observer (display board), State (spot) |
| Vending machine | 2 | State |
| Logger framework | 2 | Chain of Responsibility, Singleton, Strategy (appenders) |
| LRU cache | 2 | Composition of HashMap + doubly linked list |
| Library management | 2 | Repository, Observer (reservations) |
| Tic-tac-toe / Snake and ladder | 2 | Strategy (players), Factory |
| ATM | 3 | State, Chain of Responsibility (cash dispenser) |
| Elevator system | 3 | State, Strategy (scheduling), Observer |
| Rate limiter (class level) | 3 | Strategy (token bucket, sliding window), concurrency |
| Splitwise | 3 | Strategy (split types), Factory |
| BookMyShow (movie tickets) | 4 | Concurrency (seat locking), Observer, Facade |
| Hotel booking | 4 | Repository, Strategy (pricing), concurrency |
| Chess | 4 | Strategy/polymorphism (moves), Command (undo) |
| Food delivery order flow | 5 | State, Observer, saga-style compensation (links to SysDraw) |

**Java interview question bank:** around 150 short items to start (predict the output, spot the bug, explain the trace), each linked to the lesson that explains it.

## The LLD workflow: "design a car parking lot"

Every LLD problem follows the same nine steps an interviewer expects; Guided mode walks you through them, Interview mode times them, and the app checks each step with something concrete.

1. **Clarify requirements.** The app lists clarifying questions with default answers you can change: how many floors, which vehicle types (bike, car, truck, EV), spot sizes, hourly vs flat pricing, multiple entry/exit gates, payment methods. Your answers set which hidden tests apply.
2. **Actors and use cases.** Pick actors (Driver, Attendant, Admin, System) and use cases (park, unpark, pay, show free spots, add floor). Shown as a small use-case list you can edit.
3. **Find the entities.** A noun-extraction helper highlights nouns in the requirements (lot, floor, spot, vehicle, ticket, gate, payment, fee). You drag them onto the class diagram as candidate classes; the app creates empty Java classes.
4. **Relationships.** Draw them in UML: `ParkingLot` *composes* `Floor` (1..\*), `Floor` *composes* `ParkingSpot`, `Ticket` *associates* `Vehicle` and `ParkingSpot`, `Car`/`Bike`/`Truck` *extend* `Vehicle`. The code updates as you draw. A tip explains composition vs aggregation here.
5. **Behaviour and APIs.** Add method signatures: `Ticket park(Vehicle v)`, `Receipt unpark(Ticket t)`, `boolean canFit(Vehicle v)`. Rule checks flag misplaced responsibilities (e.g. fee calculation inside `ParkingSpot`).
6. **Apply patterns where they earn their place.** `FeeStrategy` (hourly, flat, weekend) via Strategy; `SpotAssignmentStrategy` (nearest, by floor); a `VehicleFactory`; `Observer` for display boards; discuss whether `ParkingLot` should be a Singleton (and why dependency injection is usually better). The app shows the pattern overlay on your diagram.
7. **Implement and run.** Fill in the methods; run the visible JUnit tests. Click a failing test to trace it and watch which object held the wrong state.
8. **Concurrency.** A hidden test parks 100 cars from 8 threads; without synchronisation two cars get the same spot. The threads view shows the race; you fix it with a lock per floor or an atomic spot claim, and compare the options.
9. **Extend.** Follow-up prompts arrive one at a time: "add EV charging spots", "add monthly passes", "add a new vehicle type". The rubric checks how many existing classes you had to modify: a good design adds new classes instead (Open/Closed).

**Scoring (rubric example)**

| Check | Weight |
| --- | --- |
| Hidden functional tests pass | 40% |
| Concurrency test passes | 15% |
| Follow-up "new vehicle type" needs changes in at most 2 existing files | 15% |
| No error-level rule findings (SRP, OCP, encapsulation) | 15% |
| Strategy used for pricing (or an equivalent extensible design) | 10% |
| Clarifying questions answered before coding | 5% |

At the end, the app shows your design next to one or two reference solutions with notes on the trade-offs, so you can explain your choices the way an interviewer wants to hear them.

## Modes and review rules

JavaLab reuses the platform's `ModeController` from SysDraw and adds two Java-specific modes: Predict and Refactor.

| Mode | What you do | Success |
| --- | --- | --- |
| Learn | Play a lesson: code + trace + narration, pausing at predict points | Lesson quiz passed |
| Sandbox | Write any Java, see the diagram, run and trace it | None; free play |
| Guided LLD | Work through an LLD problem's nine steps with hints | Each step's check passes |
| Interview | Same problem, 45-minute timer, no hints, follow-ups arrive at set times | Rubric score |
| Debug | Get code with a hidden bug (NPE, broken `equals`/`hashCode`, ConcurrentModificationException, deadlock, memory leak, wrong pattern) plus its symptom | Failing test now passes |
| Predict | Read a snippet, choose the output or next state, then watch the trace | Correct answer; streak tracked |
| Refactor | Turn given code into a pattern ("replace this switch with Strategy") while keeping tests green | Tests pass and the target rule is satisfied |

Progress (attempts, scores, time, weak topics) is stored locally and shown on a Progress page, shared with SysDraw's.

**Initial review rules (on the CodeModel)**

| Rule | Principle | Detects | Suggests |
| --- | --- | --- | --- |
| switch-on-type | OCP | `switch`/`if-else` chains on a type field or `instanceof` | Strategy, polymorphism |
| god-class | SRP | Too many methods/fields, low cohesion (LCOM), many unrelated dependencies | Split by responsibility |
| refused-bequest | LSP | Override that throws `UnsupportedOperationException` or empties the parent's behaviour | Rethink the hierarchy, composition |
| fat-interface | ISP | Interface whose implementers leave several methods empty | Split the interface |
| new-in-high-level | DIP | Service class creating concrete repositories/clients with `new` | Constructor injection |
| public-mutable-field | Encapsulation | Non-final public fields, getters returning internal mutable collections | Private fields, unmodifiable views |
| equals-without-hashcode | Java | `equals` overridden without `hashCode` (or the reverse) | Implement both, or use a record |
| mutable-static-state | Java | Non-final static fields mutated by instance methods | Instance state, DI |
| unsafe-singleton | Java | Lazy singleton without synchronisation | Holder idiom or enum |
| inheritance-for-reuse | OOP | Deep hierarchy (> 3) or subclass using few parent methods | Composition |
| anemic-domain | OOP | Entities with only getters/setters and all logic in one service | Move behaviour to entities |
| catch-all-exception | Java | `catch (Exception e)` swallowing errors | Specific exceptions, rethrow |

**Pattern detection** recognises roles structurally: an interface with several implementations injected into a class that calls it (Strategy), a class holding a list of listeners and calling them (Observer), a private constructor with a static instance (Singleton), a class wrapping the same interface it implements (Decorator/Proxy). It is a heuristic and labels its confidence.

## Tech stack and conventions

JavaLab keeps SysDraw's stack and adds an editor, a Java parser and the Java runner.

| Concern | Choice | Notes |
| --- | --- | --- |
| Monorepo | pnpm workspaces; `apps/host`, `apps/sysdraw`, `apps/javalab`, `packages/platform`, `runner/` | One `pnpm dev` starts the host with both apps |
| UI, state, schemas | React, Tailwind, Radix, Zustand + Immer, Zod (same as SysDraw) | Shared via `packages/platform` |
| Code editor | Monaco (`@monaco-editor/react`) | Java highlighting, markers, decorations for the current step |
| Java parsing (browser) | `java-parser` (the parser behind prettier-plugin-java) in a Web Worker → CodeModel | Fast, offline; enough for structure and relationships |
| Java parsing (accurate, optional) | JavaParser library inside the runner, `POST /parse` | For symbol resolution when the browser parse is ambiguous |
| Diagrams | React Flow + elkjs auto-layout; custom UML node and edge types | Same canvas library as SysDraw |
| Sequence diagram, memory view | Custom SVG components | Driven by the trace player |
| Runner | Java 21, Maven, JDK `HttpServer` (no web framework), JDI (`jdk.jdi`), `javax.tools`, JUnit 5 Platform Launcher, Jackson | Start with `pnpm runner`; Java code style: Google Java Format |
| Tests | Vitest (TS), JUnit 5 (runner), Playwright smoke tests | Runner has golden-trace tests |

**Install on your Mac before J09:** a JDK 21 (`brew install openjdk@21`, then follow the symlink note Homebrew prints) and Maven (`brew install maven`). Check with `java -version` and `mvn -v`.

**Conventions**

- Registry ids: `lesson.collections.hashmap-internals`, `pattern.strategy`, `lld.parking-lot`, `rule.switch-on-type`, `renderer.hashmap`, `quiz.string-pool-01`.
- Each content item is a folder: `entry.ts` + `files/*.java` + `trace.json` (+ `tests/` for LLD).
- Java sample code uses Java 21, package names in lower case, no frameworks (Spring only appears in mapping notes).
- Every rule ships with a passing and a failing Java fixture.
- Golden traces: the runner's tests compare a fresh trace of each fixture with the committed one, so runner changes can't silently break lessons.

## Roadmap

The MVP is about 31 sessions: 1 monorepo move, 21 JavaLab sessions (a few content sessions split into a/b), 3 for the SysDraw pack and 2 for the bridge.

&#91;embedded content: Roadmap · monorepo move, 3 JavaLab phases, 2 parallel lanes\]

Phases are equal width, not to scale. Each diamond is the check that must pass before the next phase starts. The SysDraw pack only needs M01, so you can switch to it whenever you want a break from Java.

**After MVP (as needed):** an AI interviewer for LLD rounds that asks follow-ups and reviews your design; Spring Boot track (DI container internals, transactions, JPA N+1 shown in a trace); Kotlin comparisons; export of a code board as a ZIP or GitHub gist; generating SysDraw service nodes from a JavaLab hexagonal project (reverse bridge).

## Session prompts

Paste one prompt per fresh session; the `CLAUDE.md` files supply the context. Each prompt has the same shape: Goal, Read, Build, Out of scope, Done when.

### Step 0 — Monorepo move (in the SysDraw repo)

**M01 · Monorepo and shared platform**

```markdown
TASK M01 — Convert the SysDraw repo into a pnpm monorepo with a shared platform package.
Goal: same SysDraw behaviour, new layout, ready for a second app. NO feature changes.
Read: docs/ARCHITECTURE.md, docs/PROGRESS.md, docs/JAVALAB-SPEC.md sections
"How to use this doc", "Architecture" and "Connecting SysDraw and JavaLab" only.
Build:
- pnpm workspace: apps/sysdraw (move current app here, keep its docs in apps/sysdraw/docs),
  apps/host (Vite app that lazy-mounts apps at /sysdraw and /javalab; /javalab shows
  "coming soon"), packages/platform.
- Move generic modules into packages/platform with no behaviour change: registry kit
  (define* helper factory, auto-discovery), workspace/projects/tabs store, persistence
  (Dexie, migrations, import/export), command bus/undo, mode framework (ModeController),
  problem framework, progress tracking, ui kit (layout, panels, buttons, theme).
- Add Board.kind ('system' default via migration) and an empty Link store + types.
- SysDraw imports these from platform; fix imports; boundaries lint updated.
- Root CLAUDE.md = root Context Pack from the spec; apps/sysdraw/CLAUDE.md = old Context Pack.
Out of scope: JavaLab code, new features.
Done when: pnpm dev opens /sysdraw and every existing board loads unchanged; all old
tests pass; a Playwright smoke test opens a saved board.
```

### JavaLab — Phase A: foundation

**J01 · Scaffold JavaLab**

```markdown
TASK J01 — Create apps/javalab on the shared platform.
Read: root CLAUDE.md, packages/platform/README.md, docs/JAVALAB-SPEC.md.
Build:
- apps/javalab with folders: core, registry (lessons, patterns, lld, rules, renderers,
  quizzes), editor, model, diagram, trace, views (memory, sequence, threads, collections,
  bytecode, console), runner-client, rules, problems, modes, app. index.ts + README per folder.
- Split the spec into apps/javalab/docs: ARCHITECTURE.md, DATA-MODEL.md, TRACE-AND-RUNNER.md,
  VIEWS.md, CURRICULUM.md, LLD-WORKFLOW.md, MODES-RULES.md, ROADMAP.md, PROGRESS.md.
- apps/javalab/CLAUDE.md = JavaLab Context Pack.
- Shell using platform layout: projects | palette (Lessons, Patterns, LLD, Sandbox) |
  centre split (code left, diagram right) | inspector | bottom drawer (Memory, Sequence,
  Threads, Console, Tests, Findings tabs). Mounted at /javalab in the host.
Done when: /javalab shows the shell; boards of kind 'code' can be created and saved.
```

**J02 · Core schemas**

```markdown
TASK J02 — JavaLab data model.
Read: apps/javalab/docs/DATA-MODEL.md, packages/platform/src/index.ts.
Build: Zod schemas + types for CodeBoard, SourceFile, CodeModel, Trace (with diff steps),
TestResult and every registry entry type; migration registered with platform; fixtures:
a 3-class parking-lot board and a 40-step hand-written trace of a small program.
Done when: fixtures parse; invalid data fails with readable messages.
```

**J03 · Registry kinds**

```markdown
TASK J03 — Registry for lessons, patterns, LLD problems, rules, renderers, quizzes.
Read: apps/javalab/docs/DATA-MODEL.md, packages/platform registry kit README.
Build: defineLesson/definePattern/defineLldProblem/defineRule/defineRenderer/defineQuiz
using the platform kit; folder-based discovery (entry.ts + files/*.java + trace.json);
palette lists from registry with search and filters; seed 1 lesson, 1 pattern (Strategy),
1 LLD problem (parking lot, requirements only), 1 rule stub.
Done when: adding a folder makes the item appear in the palette with no other edits.
```

**J04 · Code editor**

```markdown
TASK J04 — Multi-file Monaco editor.
Read: apps/javalab/src/core/index.ts, src/editor/README.md, platform store API.
Build: file tree (add/rename/delete file, packages as folders), tabs, Java highlighting,
diagnostic markers API, current-line decoration API (for the player), breakpoints gutter,
format on save (simple formatter or prettier-plugin-java), edits stored as board files with
debounced undoable commands.
Done when: J-F1 acceptance check passes (with diagnostics stubbed until J05).
```

**J05 · Parser to CodeModel**

```markdown
TASK J05 — Parse Java into a CodeModel in a Web Worker.
Read: apps/javalab/docs/DATA-MODEL.md (CodeModel), src/model/README.md.
Build: java-parser in a worker; extract types, fields, methods, calls, instantiations;
derive relations: extends/implements -> inheritance/realization; field of type T ->
association; field initialised with `new` inside the owner and never exposed -> composition;
field set from constructor/setter param -> aggregation; method param/local/new -> dependency;
List/Set/Map/array fields -> multiplicity '0..*'. Syntax errors -> diagnostics with ranges.
Done when: unit tests on 10 fixtures give the expected types and relations; 2,000 lines
parse in under 300 ms.
```

**J06 · Class diagram**

```markdown
TASK J06 — UML class diagram from the CodeModel.
Read: src/model/index.ts, src/diagram/README.md, platform canvas helpers.
Build: React Flow UML node (stereotype, name, fields, methods, visibility symbols,
static underlined, abstract italic), six edge types with correct UML arrowheads and
multiplicity labels, package groups, elkjs auto-layout for new types, saved layout,
click-to-code and code-cursor-to-diagram highlight, collapse members, filter (hide
dependencies / show only selected package).
Done when: the parking-lot fixture renders correctly and layout survives reload.
```

**J07 · Diagram-to-code editing**

```markdown
TASK J07 — Two-way sync.
Read: src/model/index.ts, src/diagram/index.ts, src/editor/index.ts.
Build: code generator for: add class/interface/enum/record/abstract class (new file in
the right package), add/rename/delete field and method, change visibility/static/final,
draw inheritance/realization (adds extends/implements + abstract method stubs), draw
composition/aggregation/association (adds field of the right type and collection when
multiplicity is many). Minimal text edits, never whole-file rewrites; each is one undoable
command; re-parse confirms.
Done when: J-F2 acceptance check passes both ways.
```

**J08 · Trace player and memory view**

```markdown
TASK J08 — Replay traces.
Read: apps/javalab/docs/TRACE-AND-RUNNER.md (player), src/trace/README.md, src/views/memory/README.md.
Build: player (state rebuild from snapshot + diffs, step over/into/out/back, scrubber,
breakpoints, speed); memory view (frames with locals; heap objects with arrows; String
pool and static bands; collectable objects greyed; hover a value to highlight its arrow);
console view; editor current-line highlight; object diagram view. Works on the J02 fixture trace.
Done when: J-F3 and J-F4 acceptance checks pass using the fixture trace.
```

### JavaLab — Phase B: real execution

**J09 · Java runner**

```markdown
TASK J09 — Build runner/ (Java 21, Maven).
Read: apps/javalab/docs/TRACE-AND-RUNNER.md, apps/javalab/src/core/schemas/trace.ts (JSON shape only).
Build:
- JDK HttpServer on 127.0.0.1:7071; endpoints /health, /compile, /trace, /test, /bytecode.
- In-memory compile with javax.tools; diagnostics with file/line/col.
- /trace: separate JVM with JDWP, JDI attach, events filtered to user classes, frames +
  locals + reachable heap (depth/count limits, JDK objects summarised unless a renderer
  hint asks for internals), threads and monitors, diff steps + snapshot every 500,
  limits (10 s, 50k steps, 1 MB output, -Xmx256m), temp dir cleanup.
- /test: JUnit 5 Platform Launcher; per-test result; hidden tests flagged by folder.
- /bytecode: javap -c -v per class.
- start.sh, README, golden-trace tests for 5 fixtures.
Out of scope: UI.
Done when: mvn test passes; curl examples in README work; traces validate against the
Trace JSON schema exported from apps/javalab (schema file committed in runner/src/test/resources).
```

**J10 · Runner client and recording**

```markdown
TASK J10 — Connect the UI to the runner.
Read: src/runner-client/README.md, src/trace/index.ts, runner/README.md (API only).
Build: runner status dot (polls /health), Run / Trace / Test buttons, compile errors as
editor markers, "runner offline" guidance with the start command, cancel run; script
`pnpm javalab:record <folder>` that saves trace.json for registry items; re-record all
seeded items.
Done when: J-F8 acceptance check passes; a Sandbox program traces end to end.
```

**J11 · Sequence diagram and exceptions**

```markdown
TASK J11 — Sequence view.
Read: src/trace/index.ts, src/views/sequence/README.md.
Build: lifelines per object (and per class for static calls), call/return arrows with
args and return values, self-calls, exception arrows in red with stack, collapse JDK
calls, current step marker, click arrow -> jump player to that step.
Done when: J-F5 acceptance check passes on the parking-lot reference solution.
```

**J12 · Collection renderers**

```markdown
TASK J12 — Collection internals.
Read: src/views/collections/README.md, src/registry/renderers/, TRACE-AND-RUNNER.md (renderer hints).
Build: defineRenderer entries + components for HashMap/HashSet (table, buckets, chains,
tree bins, resize animation), ArrayList (backing array, size vs capacity, growth),
LinkedList, TreeMap (red-black tree), PriorityQueue (heap as tree + array), ArrayDeque,
ConcurrentHashMap (bins). Memory view uses a renderer when renderHint matches; toggle
"raw fields". Ensure runner sends the needed internals.
Done when: J-F6 acceptance check passes.
```

**J13 · Threads and concurrency view**

```markdown
TASK J13 — Concurrency visualisation.
Read: src/views/threads/README.md, src/trace/index.ts.
Build: thread lanes over time coloured by state, lock acquire/wait/release markers, a
"who holds what" table at the current step, deadlock detection (cycle in wait-for graph)
highlighted in red, per-thread stack in the memory view, race-condition lesson fixtures
(counter++ lost updates, check-then-act). Runner: verify multi-thread events are recorded.
Done when: J-F7 acceptance check passes.
```

**J14 · Review rules and pattern detection**

```markdown
TASK J14 — Design review.
Read: apps/javalab/docs/MODES-RULES.md, src/rules/README.md, src/model/index.ts.
Build: rule engine running on every CodeModel change; the 12 initial rules, each with
passing/failing fixtures; findings panel with jump-to-code; pattern detection for
Strategy, Observer, Singleton, Decorator, Factory, State, Builder with confidence; pattern
overlay on the class diagram.
Done when: J-F9 acceptance check passes.
```

**J15 · LLD problem engine**

```markdown
TASK J15 — Problems with tests and rubric.
Read: apps/javalab/docs/LLD-WORKFLOW.md, src/problems/README.md, runner-client API.
Build: problem start screen (clarifying questions with defaults), the nine guided steps UI
(noun extraction helper, actors/use cases editor, step checks), visible/hidden test runs,
rubric scoring incl. "files changed for follow-up" (diff against snapshot taken before the
follow-up), reference solution comparison view. Complete the parking lot problem fully
(starter, tests, follow-ups, two reference solutions).
Done when: J-F11 acceptance check passes for the parking lot.
```

### JavaLab — Phase C: content and modes

**J16 · Core Java and OOP lessons**

```markdown
TASK J16 — Lessons, Core + OOP tracks (CURRICULUM.md).
Read: apps/javalab/docs/CURRICULUM.md, one existing lesson folder as the example.
Build: each lesson folder: Java files, recorded trace (pnpm javalab:record), narration by
step, 2 predict quizzes, 3 interview questions. If the list is too long for one session,
do Core now and note OOP as the next session (J16b).
Done when: lessons play in Learn mode; registry tests pass.
```

**J17 · Collections, concurrency, JVM and modern Java lessons**

```markdown
TASK J17 — Remaining tracks. Same format as J16; split into J17a/J17b if needed.
JVM topics that can't be traced use authored step animations labelled "illustration".
```

**J18 · Design pattern catalog**

```markdown
TASK J18 — 23 GoF patterns + principles + Java-side microservice patterns.
Read: CURRICULUM.md (Design patterns), src/registry/patterns/strategy as the example.
Build: each pattern folder: intent, problem, roles, structure code, realistic example
(not shapes/animals), recorded trace, when/when-not, Java variants, related, interview Qs,
one Refactor-mode exercise ("turn this into X" with tests). Split by category across
sessions (J18a creational+structural, J18b behavioral, J18c principles+microservice-java).
Done when: every pattern passes the registry completeness test.
```

**J19 · LLD problem library**

```markdown
TASK J19 — Remaining LLD problems from CURRICULUM.md, 3–4 per session.
Read: LLD-WORKFLOW.md, src/registry/lld/parking-lot as the example.
Build per problem: requirements, clarifying questions, starter, visible + hidden tests,
concurrency test where relevant, 2 follow-ups with tests, rubric, 1–2 reference solutions
that pass everything.
Done when: reference solutions score 100% in the rubric.
```

**J20 · Modes and progress**

```markdown
TASK J20 — Learn, Sandbox, Guided LLD, Interview, Debug, Predict, Refactor.
Read: MODES-RULES.md, platform ModeController API, src/modes/README.md.
Build: the seven controllers, mode switcher, Interview timer and timed follow-ups,
Debug items (10 bugs with symptoms and fixing tests), Predict streaks, Refactor checks,
Progress page with weak-topic suggestions (shared progress store).
Done when: each mode works end to end on at least one item.
```

**J21 · Interview question bank and polish**

```markdown
TASK J21 — Question bank + polish.
Build: 150 quiz items (predict output, spot the bug, MCQ) linked to lessons; random
practice set by topic; keyboard shortcuts; performance pass (50k-step trace,
2,000-line project); empty and error states.
Done when: Lighthouse accessibility >= 90; perf fixtures pass.
```

**J22 · Adjustable workspace layout**

```markdown
TASK J22 — Collapsible side panels and bottom drawer, resizable Coding/Workflow split,
draggable drawer tabs, and layout shortcuts.
Goal: give the Coding (editor) and Workflow (diagram) panes more room without losing
one-click access to the side panels and the bottom drawer. Look and feel match SysDraw.
Read: apps/javalab/docs/VIEWS.md ("Workspace layout controls"), MODES-RULES.md (shortcut
conventions), src/app/README.md, src/app/shell/ (AppShell, Dock, BottomDrawer, layout.ts).
SysDraw's apps/sysdraw/src/app/layout/AppShell.tsx (LeftRail/RightRail) is the visual
reference only; do not import from it.
Build:
- Side docks (left: Projects & Palette; right: Inspector / LLD guide / Practice), SysDraw
  style: a panel header with the title and a PanelLeftClose / PanelRightClose icon button.
  Collapsed, the dock becomes a 40 px rail at its own screen edge with a PanelLeftOpen /
  PanelRightOpen button, one icon per section (FolderTree = Projects, Shapes = Palette)
  and the title written vertically. Content stays mounted; focus moves to the counterpart
  button. Open/closed persisted per board.
- Bottom drawer: Hide/Show is a PanelBottomClose / PanelBottomOpen icon button with
  aria-expanded and a "(Ctrl/⌘+J)" tooltip; the tab strip stays visible when hidden.
  Like SysDraw's metrics drawer, its top edge is a drag handle: drag up to grow it (the
  Coding | Workflow panes give up the height), down to shrink; ↑/↓, Page Up/Down, Home/End
  and Enter on the focused handle; double-click or a Maximize2 / Minimize2 icon maximises.
  Height capped so the editor always keeps a strip; size persisted per device.
- Coding | Workflow divider: pointer and arrow-key resize, min pane widths, double-click
  or Ctrl/⌘+Alt+0 restores 50 %; split persisted per board.
- Drawer tabs reorder by drag (no accidental activation or text selection) and by
  Ctrl/⌘+Shift+←/→ on the focused tab; order and selected tab persisted per board.
- Shortcuts: Ctrl/⌘+\ both docks, Ctrl/⌘+Alt+←/→ left/right dock, Ctrl/⌘+Alt+↑/↓ split,
  Ctrl/⌘+Alt+0 reset split, Ctrl/⌘+Shift+←/→ move tab; keep Ctrl/⌘+J and Alt+1…7. Ignored
  in text fields and dialogs; all listed in the Shortcuts help.
Out of scope: resizable dock widths, per-board drawer height, touch/mobile layout, layout presets, new views,
runner changes.
Done when: J-F13 acceptance check passes — each dock collapses to an icon rail at its own
edge and reopens from it (header and rail icons match SysDraw); the drawer hides and shows
from its icon and resizes by dragging its top edge; the divider resizes and resets; drawer tabs reorder by mouse and keyboard;
reopening a board restores its layout; every shortcut works and appears in help.
```

### SysDraw microservices pack (any time after M01)

**M02 · Microservice pattern components**

```markdown
TASK M02 — Microservice patterns as SysDraw components and behaviors.
Read: apps/sysdraw/docs/ARCHITECTURE.md, ENGINE.md (behaviors), registry component template.
Build components + behaviors: saga orchestrator, saga choreography (event chain), transactional
outbox + relay, CQRS (write model, read model with projection lag), event store (event sourcing),
service registry/discovery, config server, BFF, strangler facade, sidecar, bulkhead setting on
edges, idempotency setting on write edges, dead-letter queue. Spring Cloud / Resilience4j names
in providerNames notes.
Done when: each has docs and a behavior test.
```

**M03 · Transaction and consistency timeline**

```markdown
TASK M03 — Show distributed transactions over time.
Read: apps/sysdraw/src/engine/index.ts, metrics-ui README.
Build: a timeline view per business flow: saga steps, a failure injected at step N, and the
compensations running in reverse; outbox relay delay; CQRS read-model staleness; duplicate
delivery and idempotency handling. Chaos event "fail step N".
Done when: failing payment in a 4-step order saga shows the 3 compensations in order.
```

**M04 · Microservice problems and anti-pattern rules**

```markdown
TASK M04 — Problems + rules.
Build rules: shared database between services, distributed monolith (long sync call chains),
chatty services, no DLQ on consumers, non-idempotent retried writes, missing timeouts, cyclic
service dependencies. Problems: e-commerce order flow (saga), food delivery, payments with
outbox, migrating a monolith (strangler). Each with debug variants.
Done when: each rule has passing/failing fixtures; problems' reference designs pass.
```

### Bridge (after J07 and M01)

**B01 · Open class design from SysDraw**

```markdown
TASK B01 — Link SysDraw nodes to JavaLab boards.
Read: docs/JAVALAB-SPEC.md section "Connecting SysDraw and JavaLab", packages/platform/src/links,
apps/sysdraw/src/canvas/README.md, apps/javalab/src/registry/README.md.
Build: platform Link store + createCodeBoardFor(SeedInput); SysDraw builds SeedInput from a
node (flows, edges, resilience settings, patterns) and adds "Open class design" on double-click
and context menu; JavaLab seed generator (hexagonal skeleton per the mapping table); host
navigation; JavaLab breadcrumb back to the SysDraw node; link badge on linked SysDraw nodes.
Done when: J-F12 acceptance check passes; re-opening reuses the same board.
```

**B02 · Design drift**

```markdown
TASK B02 — Summary back-sync.
Build: JavaLab computes summary (endpoints, outbound ports/clients, patterns) on save into
Link.summary; SysDraw shows a drift warning when dependencies don't match the node's edges,
with "add missing edge" / "open code" actions.
Done when: adding InventoryClient in code shows a drift warning in SysDraw.
```

## Templates

After the build sessions, all growth is content. Each template below is a complete session prompt once the blanks are filled.

**Add a lesson**

```markdown
TASK — Add lesson: <title> (track <core|oop|collections|concurrency|jvm|modern>, level <1-5>).
Read: apps/javalab/docs/CURRICULUM.md, one lesson folder in the same track as the example.
Build: folder src/registry/lessons/<track>/<id>/ with entry.ts, files/*.java (short, realistic),
trace.json via pnpm javalab:record, narration keyed to step numbers, 2 predict quizzes,
3 interview questions, links to related lessons/patterns.
Done when: it plays in Learn mode and registry tests pass.
```

**Add a design pattern**

```markdown
TASK — Add pattern: <name> (<category>).
Read: src/registry/patterns/strategy/ as the example.
Build: intent, problem, roles, minimal structure code, realistic example + trace, when /
when-not, Java variants, related patterns, interview questions, a Refactor exercise with
tests, and a detection heuristic if feasible.
Done when: it appears in the catalog, the overlay highlights its roles on the example.
```

**Add an LLD problem**

```markdown
TASK — Add LLD problem: <title>, level <1-5>.
Read: apps/javalab/docs/LLD-WORKFLOW.md, src/registry/lld/parking-lot/ as the example.
Build: requirements, clarifying questions with defaults, nine guided step checks, starter
code, visible + hidden JUnit tests, concurrency test if shared state exists, 2 follow-ups
with tests, rubric, 1-2 reference solutions with trade-off notes.
Done when: reference solutions score 100%; starter code compiles and fails the hidden tests.
```

**Add a review rule**

```markdown
TASK — Add rule: <id> (<principle>).
Read: src/rules/README.md, one existing rule.
Build: defineRule with check(CodeModel), explanation, fix hint, suggested pattern,
failing and passing Java fixtures, tests.
Done when: the failing fixture shows exactly the expected findings.
```

**Add a collection/object renderer**

```markdown
TASK — Add renderer for <class name>.
Read: src/views/collections/README.md, renderer.hashmap as the example, runner renderer hints.
Build: defineRenderer entry, component, runner hint for needed internals, a lesson fixture
that exercises it.
Done when: the memory view uses it automatically and "raw fields" toggle still works.
```

**Handoff note (appended to the app's `docs/PROGRESS.md` every session)**

```markdown
## <Session id> — <title> — <date>
Status: done | partial
Changed: <folders/files>
Public APIs added/changed: <signatures>
Registry entries added: <ids>
Tests: <count added>, all passing
Known gaps / follow-ups: <bullets>
Next suggested session: <id>
```
