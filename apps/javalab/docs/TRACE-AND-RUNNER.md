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
