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
