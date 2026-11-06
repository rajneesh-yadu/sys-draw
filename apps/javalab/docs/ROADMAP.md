# JavaLab — Roadmap and session prompts

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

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

- apps/sysdraw — system design (HLD) simulator. Docs: apps/sysdraw/docs/
- apps/javalab — Java, OOP, design patterns and LLD illustrator. Docs: apps/javalab/docs/
- apps/host — thin shell that mounts both apps at /sysdraw and /javalab (same origin)
- packages/platform — shared: registry kit, workspace/tabs, persistence, modes,
  problems, ui kit, cross-app links. Docs: packages/platform/README.md
- runner/ — local Java 21 service that compiles, runs and traces Java code.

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

## Roadmap

The MVP is about 31 sessions: 1 monorepo move, 21 JavaLab sessions (a few content sessions split into a/b), 3 for the SysDraw pack and 2 for the bridge.

```
M01 ──▶ Phase A: J01–J08 (foundation) ◆ ──▶ Phase B: J09–J15 (real execution) ◆ ──▶ Phase C: J16–J21 (content, modes) ◆
  ├──▶ SysDraw pack: M02 → M03 → M04            (any time after M01)
  └──▶ Bridge: B01 → B02                         (after J07 and M01)
```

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
practice set by topic; keyboard shortcuts; onboarding tour; performance pass (50k-step trace,
2,000-line project); empty and error states.
Done when: Lighthouse accessibility >= 90; perf fixtures pass.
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
