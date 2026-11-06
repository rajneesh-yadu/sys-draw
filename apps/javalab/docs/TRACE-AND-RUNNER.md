# JavaLab — Trace and runner

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Execution and trace engine

Two sources produce the same `Trace`: recorded traces shipped with lessons (always available) and the local runner (for your own code). Recorded traces are made by the runner itself, so they are real executions, not hand-drawn.

**Source 1 — Recorded traces**

- Each lesson, pattern and quiz folder contains its Java files plus a `trace.json`.
- A script `pnpm javalab:record <folder>` sends the files to the runner and saves the trace. Content sessions run it once and commit the JSON.
- Narration is attached by step number in the registry entry, not in the trace, so text can change without re-recording.

**Source 2 — The local runner (`runner/`)**

A small Java 21 Maven project that you start with `./runner/start.sh` (or `pnpm runner`). It listens only on `127.0.0.1:7071`.

| Endpoint         | Does                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`    | Version, JDK version, ready flag (UI shows a green/grey "Runner" dot)                                                                          |
| `POST /compile`  | Compiles files in memory with `javax.tools.JavaCompiler`; returns diagnostics with file/line/column                                            |
| `POST /trace`    | Compiles, launches a separate JVM with the debug agent, attaches with JDI, records steps, returns a `Trace`                                    |
| `POST /test`     | Compiles code + JUnit 5 tests, runs them with the JUnit Platform launcher, returns `TestResult[]` (and optionally a trace of one failing test) |
| `POST /bytecode` | Returns `javap -c -v` output per class for the bytecode view                                                                                   |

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

## Player implementation notes (J08)

Code in `src/trace` (pure TS). `prepareTrace(trace)` scans the trace once (O(steps)): snapshot
indices, the step thread's stack depth and top method after every step, and stdout offsets.
`stateAt(prepared, i, from?)` rebuilds the full `ExecState` (heap, stacks, threads, stdout up to the
step, collectable ids) from the nearest snapshot; given the state it is coming from and no snapshot
in between, it replays forward from there instead (single steps cost one diff). States are never
mutated, so a view can keep the one it drew.

- **Step into** = next step. **Step back** = previous step (full rebuild, same result as arriving
  forwards; tested at every step of the fixture).
- **Step over** = next step of the same thread whose stack is no deeper. **Step out** = next step
  of the same thread with a shallower stack. Other threads' steps are skipped.
- **Breakpoints** (`file:line`, from the board) stop a step that has just arrived on the line (the
  previous step of that thread was elsewhere); `return` and `thread-end` steps never stop.
  Continue runs forward to the next hit (or the end); reverse continue runs back (or to step 0).
- **Run to next call** of a method name: `runToCall(name)`.
- **Play** steps forward at 1, 2, 5, 10 or 25 steps/s and stops at a breakpoint or the end.
- **Collectable** (greyed): not reachable from any frame's `this`/locals (all threads), class
  statics, interned strings (the constant pool keeps literals alive), monitors held or waited on,
  or the value being returned at this step. A teaching view, not GC timing (the UI says so).
- Perf: 50,000 steps prepare + 500 random seeks + 2,000 forward steps run well under 1.5 s (test).

`TracePlayer` wraps this as an external store (`subscribe`/`getSnapshot`) for React's
`useSyncExternalStore`; views use `usePlayer(player)` from `@/views`. The shell keeps one player per
board in memory (`app/workspace/trace-sessions.ts`); a board still only saves a `TraceRef` (J10).

## Runner implementation notes (J09)

Code in `runner/` (Java 21, Maven, no web framework); `runner/README.md` has the API, curl
examples and the full recording rules. What the app can rely on:

- **API**: `GET /health`, `POST /compile`, `POST /trace` (returns a `Trace`), `POST /test`
  (returns `results: TestResult[]` and an optional `trace`), `POST /bytecode`. Compile errors
  come back as diagnostics with 1-based `line`, `column`, `endLine`, `endColumn`. Errors are
  `{ error }` with a 4xx/5xx status. CORS is open to `http://localhost:*` and
  `http://127.0.0.1:*` pages only; other origins and non-localhost `Host` headers get 403.
- **Trace shape** follows the diff rules in `src/core/schemas/trace.ts`. The runner's tests check
  every trace against the JSON Schema exported from `TraceSchema` (committed as
  `runner/src/test/resources/trace.schema.json`; `pnpm --filter @repo/javalab schema:trace`
  refreshes it). `src/core/trace-json-schema.test.ts` also parses the runner's five golden
  traces with the full `TraceSchema`, integrity checks included.
- **Steps**: step 0 is the main thread's `thread-start` snapshot at the first user line (main's
  own entry has no separate `call`). `call` steps carry the new stack (line = method's first
  line), `return` steps still show the returning frame plus `returnValue`, and the step after a
  return is a `line` step on the caller's line. `exception` steps have a `note` such as
  "NumberFormatException: … — caught in parse (line 18)" or "… — not caught". `lock-acquire`/`lock-release` are derived
  from held monitors between steps; `lock-wait` comes from contention and `wait()`. Output
  printed by a line appears in `stdoutAppend` of the next step.
- **Ids**: `@1, @2, …` in order of first sight (deterministic), statics `@static:<fqn>`
  (`kind: 'class-static'`, user classes once initialised). Threads are numbered 1 (main), 2, …
  in start order; JVM service threads are hidden.
- **Interned strings**: true exactly for strings no `String` constructor built (literals and
  compile-time constants). Gap: `intern()` of a string not yet in the pool still says false.
- **JDK objects** are summarised (lists/sets/queues → `elements` + `fields.size`; maps → `fields`
  keyed by key text; `renderHint` = class name). `renderHints: ['java.util.HashMap']` in the
  request sends real internals instead (for J12 renderers). The app sends every class the
  renderer registry matches (`renderHints()` in views/collections) with Trace, traced tests and
  `pnpm javalab:record`. Inside internals the depth limit is 128 (not 16), so long LinkedLists
  and bucket chains arrive whole; the 400-objects-per-walk limit still applies.
- **Limits**: per-request `limits: { timeoutMs, maxSteps, maxOutputBytes }` (defaults 10 s, 50k,
  1 MB; caps 60 s, 200k, 4 MB). The output limit ends with outcome `step-limit` and
  `error.type: 'OutputLimit'` (the outcome enum has no output-limit value).
- **Tracing a test** (`/test` with `traceTest: 'pkg.ClassTest#method'`) runs that method directly
  (before/after hooks, no JUnit engine) so the trace only shows the test's code; a failed
  assertion gives outcome `exception`.
- **Size**: changed objects are re-sent whole, so a loop that mutates a 50-element list costs
  about 1 KB per step (≈3 MB for 2,600 steps). Fine for lessons; J21's perf pass may want
  element-level diffs or gzip on disk.

## Runner client and UI notes (J10)

- **Run** = `/compile` then `/trace`, output in the Console. **Trace** = the same, opening the
  Memory tab on step 0. **Test** = `/test` with the board's JUnit files (`*Test.java` mentioning
  `org.junit`) as visible tests and the rest as code; results go to the Tests tab and the board's
  `lastTests`. A failing test's **Trace** button replays that one test (`traceTest`).
- Compiling first costs ~50 ms and gives warnings, error markers and the main classes (a picker
  appears when there are several). Compiler markers show only while the file still has the
  content that was compiled, and not on lines the browser parser already flags.
- Every run checks `/health` first; offline, the run bar says `pnpm runner` (JDK 21 + Maven) and
  that lessons and recorded traces still work. The header dot polls `/health` (3 s offline, 10 s
  online); clicking it checks at once.
- **Cancel** aborts the request; the runner keeps going until its own limit (no cancel endpoint).
- The board saves only a `TraceRef` (`lastTrace`); the trace itself lives in the in-memory player
  and is gone after a reload (run again). Recorded traces are unaffected.
