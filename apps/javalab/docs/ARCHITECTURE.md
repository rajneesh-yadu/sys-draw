# JavaLab — Architecture

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Product vision

JavaLab makes Java visible: you write or open code, and it shows the classes as UML, the objects in memory, every method call, and whether your design would pass a low-level design (LLD) interview such as "design a car parking lot in OOP".

**Target user:** an engineer preparing for Java and LLD interview rounds who wants to understand _why_ code behaves as it does, not just memorise answers.

**Core principles**

1. **Code is the truth.** The class diagram, sequence diagram and memory view are all views of the code or its trace. Editing the diagram edits the code.
2. **One trace format.** Everything that moves on screen (stack, heap, threads, collections, sequence diagram) is replayed from a `Trace`. Recorded and live traces look identical.
3. **Data over code.** Lessons, patterns, LLD problems, review rules, quizzes and visual renderers are registry files, exactly like SysDraw components.
4. **Predict, then see.** Wherever possible, the user guesses first (the output, the next object state, which class should own a method), then the trace confirms or corrects them.
5. **Interview-shaped.** Every topic ends in what an interviewer asks: a follow-up question, an extension ("now add EV charging"), or a trade-off to defend.
6. **Local-first.** Works offline in the browser; only running your own code needs the local runner on your Mac.

**Glossary**

| Term        | Meaning                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| Code board  | One tab in JavaLab: a set of Java source files, their diagram layout, traces and test results        |
| CodeModel   | The parsed structure of the code: types, fields, methods, relationships                              |
| Trace       | The recorded execution: an ordered list of steps with stack frames, heap objects, threads and output |
| Runner      | Small Java 21 program on localhost that compiles, runs, traces and tests code                        |
| Lesson      | A short concept unit (e.g. "HashMap internals") with code, a recorded trace, narration and a quiz    |
| Pattern     | A design pattern entry: intent, roles, structure, sequence, Java code, trace, when not to use        |
| LLD problem | A design exercise (parking lot, elevator) with requirements, starter code, JUnit tests and a rubric  |
| Rule        | A static design check on the CodeModel (e.g. "switch on type violates Open/Closed")                  |
| Renderer    | A registry entry that draws a specific class specially (HashMap as buckets, not as raw fields)       |
| Link        | A saved connection from a SysDraw node to a JavaLab code board                                       |

## Feature requirements

Twelve features, each with the module that owns it and a check that proves it works. Session prompts refer to these IDs.

| ID    | Feature                                                                                                                                                                            | Owning module            | Acceptance check                                                                                                                           |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| J-F1  | Multi-file Java editor with syntax highlighting, errors and formatting                                                                                                             | `editor`                 | Open a 5-file project, rename a class, see the error until all references are fixed                                                        |
| J-F2  | UML class diagram synced both ways with code: classes, interfaces, enums, records, abstract classes, fields, methods, visibility, and all six relationship types with multiplicity | `model`, `diagram`       | Add a field `List<Spot> spots` in code: a composition line with `1..*` appears. Draw an "implements" line in the diagram: the code updates |
| J-F3  | Step-through execution: step over/into/out/back, timeline scrubber, breakpoints                                                                                                    | `trace`, `player`        | Step back 10 steps and the memory view matches exactly what it showed before                                                               |
| J-F4  | Memory view: stack frames, heap objects with reference arrows, String pool, static fields, null, garbage-collectable objects greyed out                                            | `views/memory`           | `a = b` shows two arrows to one object; reassigning `b` greys out the orphaned object                                                      |
| J-F5  | Sequence diagram generated from a trace                                                                                                                                            | `views/sequence`         | Running the parking lot "park car" test draws Client → ParkingLot → Floor → Spot calls in order                                            |
| J-F6  | Collection internals: HashMap buckets and treeification, ArrayList capacity growth, LinkedList nodes, TreeMap red-black tree, ArrayDeque ring, ConcurrentHashMap bins              | `renderers`              | Inserting colliding keys shows them in one bucket; the 9th collision shows treeification (when the table is large enough)                  |
| J-F7  | Concurrency view: thread lanes, states, lock ownership, waiting, deadlock cycle highlight, `volatile`/happens-before lessons                                                       | `views/threads`          | The classic two-lock deadlock example shows a red cycle between two threads                                                                |
| J-F8  | Run your own code via the local runner, with time/step/memory limits; recorded traces when offline                                                                                 | `runner`, `trace`        | Kill the runner: lessons still play; "Run" shows a clear "start the runner" message                                                        |
| J-F9  | Design review: SOLID and OOP rules, pattern detection, findings that jump to code                                                                                                  | `rules`                  | A `switch` on vehicle type in the fee calculator raises an Open/Closed finding with a suggested Strategy refactor                          |
| J-F10 | Learning content: core Java and OOP lessons, 23 GoF patterns, Java-side microservice patterns, Java interview questions (predict the output)                                       | `registry/*`             | Every pattern entry has structure diagram, sequence, code, trace and "when not to use"                                                     |
| J-F11 | LLD problems with guided steps, starter code, visible and hidden JUnit tests, extension follow-ups and a rubric                                                                    | `problems`, `runner`     | "Design a parking lot" can be completed from blank to passing all hidden tests                                                             |
| J-F12 | Link with SysDraw: open a service's class design from SysDraw, with generated skeleton and a way back                                                                              | `platform/links`, bridge | Double-click "Orders API" in SysDraw: JavaLab opens a board with `OrderController`, `OrderService`, `OrderRepository`, `PaymentsClient`    |

**Non-functional**

- Parsing and diagram update within 300 ms of typing for 2,000 lines of code.
- The trace player handles 50,000 steps smoothly (steps stored as diffs, with periodic full snapshots).
- The runner only listens on 127.0.0.1, runs each program in a separate JVM in a temp folder, and kills runs after 10 s by default (see Safety in section 6).
- Same versioned save format and migrations as SysDraw.

## Architecture

JavaLab is a second app in the same monorepo as SysDraw: both mount in one host page, share `packages/platform`, and never import each other; only JavaLab calls the local Java runner.

```
 Browser (one origin, works offline) ─────────────────────────────────────────┐
 │  apps/host  ── /sysdraw ──▶ apps/sysdraw        ── /javalab ──▶ apps/javalab │
 │                    │                                   │                      │
 │                    └────────── packages/platform ──────┘                      │
 │                 (registry kit, workspace, persistence, links, modes, ui)      │
 │                         IndexedDB "sysdraw" (shared, scoped per app)          │
 └───────────────────────────────────────────────────────────────┬─────────────┘
                                                                  │ HTTP 127.0.0.1:7071
                                                     runner/ (Java 21, optional)
```

Everything inside the dashed box runs in the browser and works offline. The runner is optional: without it, lessons and recorded traces still play.

**JavaLab modules** (each a folder under `apps/javalab/src` with `index.ts` and a short README)

| Module          | Owns                                                                     | Depends on                       |
| --------------- | ------------------------------------------------------------------------ | -------------------------------- |
| `core`          | Zod schemas and types (section 5), migrations                            | platform                         |
| `registry`      | Lessons, patterns, LLD problems, rules, renderers, quizzes               | core, platform                   |
| `editor`        | Monaco editor, file tree, markers, step highlight                        | core, platform                   |
| `model`         | Java parser worker → CodeModel; code generator for diagram edits         | core                             |
| `diagram`       | UML class and object diagrams on React Flow                              | model, platform                  |
| `trace`         | Trace player: state rebuild, stepping, breakpoints                       | core                             |
| `views`         | Memory, sequence, threads, collections, bytecode, console, objects (J08) | trace, registry                  |
| `runner-client` | Calls the runner; status; recording script                               | core                             |
| `rules`         | Rule engine, pattern detection, findings                                 | model, registry                  |
| `problems`      | LLD steps, tests, rubric, reference comparison                           | registry, runner-client, rules   |
| `modes`         | Learn, Sandbox, Guided LLD, Interview, Debug, Predict, Refactor          | platform, all above via index.ts |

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

## Module boundaries (J01, enforced by `eslint.config.js`)

Each module is a folder under `apps/javalab/src` with an `index.ts` (its only public API) and a
README. A module may import its own files, the platform (`@repo/platform`, plus `@repo/platform/ui`
for React modules) and the modules listed here — always through their `index.ts`. JavaLab never
imports SysDraw. `core`, `model`, `trace`, `runner-client` and `rules` are pure TS (no React).

| Module          | May import                                                                       |
| --------------- | -------------------------------------------------------------------------------- |
| `core`          | —                                                                                |
| `registry`      | core                                                                             |
| `editor`        | core                                                                             |
| `model`         | core                                                                             |
| `diagram`       | core, model                                                                      |
| `trace`         | core                                                                             |
| `views`         | core, trace, registry                                                            |
| `runner-client` | core                                                                             |
| `rules`         | core, model, registry                                                            |
| `problems`      | core, registry, runner-client, rules                                             |
| `modes`         | every module above                                                               |
| `app`           | every module (composition root: shell, workspace store, autosave, routes, mount) |

`core` is listed as a dependency of every module (it holds the shared types), which the original
module table left implicit.

## Storage (J01)

JavaLab saves into the same IndexedDB database as SysDraw (`sysdraw`, one per origin), with its own
workspace **scope** `javalab` (`createDexieAdapter(undefined, { scope: 'javalab' })`): its workspace
document is meta key `javalab:workspace`, its UI state `javalab:ui`, and its board rows are tagged
`scope: 'javalab'`. SysDraw's unscoped workspace never sees code boards, and neither app can delete
the other's rows. Cross-app connections go through the shared `links` table (B01). Each board row
holds the `CodeBoard` and, beside it, its diagram layout.

## URLs (J01)

`/javalab` opens the last active board; `/javalab/board/<id>` opens that board (the address bar
follows the active board; the query string, e.g. `?from=sysdraw:…`, is kept).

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

| In SysDraw                                                                    | Generated in JavaLab                                                                                |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| The service node "Orders API"                                                 | Package `orders` with hexagonal layout: `api/`, `domain/`, `ports/`, `adapters/`                    |
| Flows that pass through the node (e.g. "Place order" write, "Get order" read) | `OrderController` with one method per flow; request/response records                                |
| The node itself                                                               | `OrderService` (use cases) and an `Order` entity stub                                               |
| Edge to a SQL/NoSQL database                                                  | `OrderRepository` port interface + adapter stub                                                     |
| Edge to Redis / cache                                                         | `OrderCache` port + cache-aside usage in the service                                                |
| Sync HTTP/gRPC edge to another service                                        | `PaymentsClient` port + adapter, wrapped by a `CircuitBreaker` if the edge has retries/timeouts set |
| Async edge to Kafka/queue                                                     | `OrderEventPublisher` port + outbox table stub if the outbox pattern is on                          |
| Saga orchestrator node (from M02)                                             | `PlaceOrderSaga` class with step and compensation methods                                           |

**Shared platform contract** (in `packages/platform/src/links`)

```ts
interface Link {
  id: string;
  from: { app: 'sysdraw'; boardId: string; nodeId: string };
  to: { app: 'javalab'; boardId: string };
  createdAt: string;
  summary?: { endpoints: string[]; dependsOn: string[]; patterns: string[]; updatedAt: string };
}
interface SeedInput {
  // what SysDraw hands over; no SysDraw types leak into JavaLab
  serviceName: string;
  flows: { name: string; op: 'read' | 'write' }[];
  dependencies: {
    name: string;
    kind: 'sql' | 'nosql' | 'cache' | 'http' | 'grpc' | 'queue';
    resilience?: { retries?: number; timeoutMs?: number; circuitBreaker?: boolean };
  }[];
  patterns: string[]; // e.g. 'outbox', 'saga-orchestrator'
}
```

SysDraw only builds a `SeedInput`; JavaLab only reads one. Neither app imports the other, which keeps sessions small and independent.

## Tech stack and conventions

JavaLab keeps SysDraw's stack and adds an editor, a Java parser and the Java runner.

| Concern                           | Choice                                                                                                                  | Notes                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Monorepo                          | pnpm workspaces; `apps/host`, `apps/sysdraw`, `apps/javalab`, `packages/platform`, `runner/`                            | One `pnpm dev` starts the host with both apps                 |
| UI, state, schemas                | React, Tailwind, Radix, Zustand + Immer, Zod (same as SysDraw)                                                          | Shared via `packages/platform`                                |
| Code editor                       | Monaco (`@monaco-editor/react`)                                                                                         | Java highlighting, markers, decorations for the current step  |
| Java parsing (browser)            | `java-parser` (the parser behind prettier-plugin-java) in a Web Worker → CodeModel                                      | Fast, offline; enough for structure and relationships         |
| Java parsing (accurate, optional) | JavaParser library inside the runner, `POST /parse`                                                                     | For symbol resolution when the browser parse is ambiguous     |
| Diagrams                          | React Flow + elkjs auto-layout; custom UML node and edge types                                                          | Same canvas library as SysDraw                                |
| Sequence diagram, memory view     | Custom SVG components                                                                                                   | Driven by the trace player                                    |
| Runner                            | Java 21, Maven, JDK `HttpServer` (no web framework), JDI (`jdk.jdi`), `javax.tools`, JUnit 5 Platform Launcher, Jackson | Start with `pnpm runner`; Java code style: Google Java Format |
| Tests                             | Vitest (TS), JUnit 5 (runner), Playwright smoke tests                                                                   | Runner has golden-trace tests                                 |

**Install on your Mac before J09:** a JDK 21 (`brew install openjdk@21`, then follow the symlink note Homebrew prints) and Maven (`brew install maven`). Check with `java -version` and `mvn -v`.

**Conventions**

- Registry ids: `lesson.collections.hashmap-internals`, `pattern.strategy`, `lld.parking-lot`, `rule.switch-on-type`, `renderer.hashmap`, `quiz.string-pool-01`.
- Each content item is a folder: `entry.ts` + `files/*.java` + `trace.json` (+ `tests/` for LLD).
- Java sample code uses Java 21, package names in lower case, no frameworks (Spring only appears in mapping notes).
- Every rule ships with a passing and a failing Java fixture.
- Golden traces: the runner's tests compare a fresh trace of each fixture with the committed one, so runner changes can't silently break lessons.
