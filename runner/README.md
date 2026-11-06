# JavaLab runner

A small Java 21 service that compiles, runs, traces and tests Java code for JavaLab. It listens
only on `127.0.0.1:7071`. Without it JavaLab still works (lessons play recorded traces); only
"run my own code" needs it.

## Start

You need a JDK 21 and Maven (macOS: `brew install openjdk@21 maven`, then follow the symlink note
Homebrew prints; check with `java -version` and `mvn -v`).

```sh
./runner/start.sh          # or: pnpm runner   (from the repo root)
./runner/start.sh --port 7072 --quiet
```

`start.sh` builds `target/javalab-runner.jar` with Maven the first time (and whenever a source file
is newer than the jar), then runs it. It prints one line per request.

```sh
cd runner && mvn test       # or: pnpm runner:test   (from the repo root)
```

## API

All bodies are JSON (`Content-Type: application/json`). A source file is
`{ "path": "demo/Main.java", "content": "..." }`, with lower-case package folders, like the app's
`SourceFile`. `javaVersion` (17 or 21, default 21) picks the language level. Errors come back as
`{ "error": "..." }` with status 400 (bad request), 403 (not from localhost), 404, 405, 413 or 415. Large responses are gzipped when the client asks for it.

| Endpoint         | Body                                                                                     | Returns                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `GET /health`    | -                                                                                        | `{ name, version, jdk, ready, javaVersions, limits, endpoints }`          |
| `POST /compile`  | `{ files, javaVersion? }`                                                                | `{ ok, diagnostics, classes, mainClasses }`                               |
| `POST /trace`    | `{ files, mainClass?, args?, stdin?, javaVersion?, limits?, renderHints? }`              | a `Trace` (apps/javalab `TraceSchema`)                                    |
| `POST /test`     | `{ files, tests: { visible, hidden }, javaVersion?, limits?, traceTest?, renderHints? }` | `{ outcome, diagnostics, results: TestResult[], stdout, stderr, trace? }` |
| `POST /bytecode` | `{ files, javaVersion?, classes? }`                                                      | `{ ok, diagnostics, classes: [{ className, file, javap }] }`              |

- **Diagnostics**: `{ file, line, column, endLine, endColumn, severity, message, code }`, with
  1-based positions and `severity` one of `error`, `warning`, `info` (`file` and positions are
  absent for global errors). Ready to become Monaco markers.
- **`mainClass`** may be left out when exactly one class has `static void main(String[])`.
- **`limits`**: `{ timeoutMs, maxSteps, maxOutputBytes }`. Defaults 10 s, 50,000 steps, 1 MB;
  caps 60 s, 200,000 steps, 4 MB. The child JVM always gets `-Xmx256m`.
- **`/trace` outcomes**: `ok`, `exception` (an exception left `main`; `error` has type, message,
  file, line), `timeout`, `step-limit` (also used for the output limit: `error.type` is
  `StepLimit` or `OutputLimit`), `compile-error` (no steps; `error` is the first compile error,
  `stderr` has them all as `file:line:col: error: ...`).
- **`/test`**: code and tests compile together against JUnit 5 (Jupiter, params included). Each
  result is a `TestResult` plus `className` and `methodName`, for example
  `{ "name": "LotTest.parksACar()", "status": "pass", "hidden": false, "durationMs": 1.2 }`.
  `fail` = an assertion failed, `error` = any other exception (the message ends with the first
  user-code location, `(at Lot.java:12)`). `@Disabled` tests are left out; visible tests come
  first. `outcome` is `ok`, `compile-error` or `timeout` (tests that did not finish are `error`
  "time limit"). `traceTest: "pkg.LotTest#method"` adds a `trace` of that one test (a test method
  without parameters).
- **`/bytecode`**: `javap -c -v -p` per class, without the header lines that name the temp folder.

### curl examples

```sh
curl -s http://127.0.0.1:7071/health

curl -s -X POST http://127.0.0.1:7071/compile -H 'Content-Type: application/json' \
  -d '{"files":[{"path":"demo/Main.java","content":"package demo;\npublic class Main {\n  public static void main(String[] args) {\n    int x = \"oops\";\n  }\n}\n"}]}'

curl -s -X POST http://127.0.0.1:7071/trace -H 'Content-Type: application/json' \
  -d '{"files":[{"path":"demo/Main.java","content":"package demo;\npublic class Main {\n  public static void main(String[] args) {\n    String a = \"hi\";\n    String b = new String(\"hi\");\n    System.out.println(a == b);\n  }\n}\n"}]}'

curl -s -X POST http://127.0.0.1:7071/test -H 'Content-Type: application/json' \
  -d '{"files":[{"path":"demo/Calc.java","content":"package demo;\npublic class Calc {\n  public static int add(int a, int b) { return a + b; }\n}\n"}],
       "tests":{"visible":[{"path":"demo/CalcTest.java","content":"package demo;\nimport static org.junit.jupiter.api.Assertions.assertEquals;\nimport org.junit.jupiter.api.Test;\nclass CalcTest {\n  @Test void adds() { assertEquals(3, Calc.add(1, 2)); }\n}\n"}],
                "hidden":[{"path":"demo/CalcHiddenTest.java","content":"package demo;\nimport static org.junit.jupiter.api.Assertions.assertEquals;\nimport org.junit.jupiter.api.Test;\nclass CalcHiddenTest {\n  @Test void negatives() { assertEquals(-3, Calc.add(-1, -2)); }\n}\n"}]}}'

curl -s -X POST http://127.0.0.1:7071/bytecode -H 'Content-Type: application/json' \
  -d '{"files":[{"path":"demo/Main.java","content":"package demo;\npublic class Main {\n  static int twice(int x) { return x * 2; }\n}\n"}]}'
```

## How `/trace` records a run

1. Compile in memory (`javax.tools`, always with `-g` so locals are readable, class path empty
   so user code never sees the runner's libraries), write the classes to a fresh temp folder.
2. Start a child JVM (`-Xmx256m`, serial GC, quick start-up flags) with JDWP, suspended; it
   connects back to a socket the runner listens on (127.0.0.1, random port). Its entry point is
   `child/TraceMain`, which makes `System.out`/`err` unbuffered (so output lands on the right
   step) and calls the user's `main`. `stdin` is fed from a file.
3. When the main class is prepared, JDI requests are turned on: line steps per thread, method
   entry/exit, exceptions, thread start/death, monitor contention and `wait`, all **excluding
   JDK, JUnit and runner classes**, all suspending the whole VM. JDK start-up runs at full speed
   before that.
4. Every event in user code becomes a step (`thread-start`, `line`, `call`, `return` with the
   return value, `exception` with a note saying where it is caught, `thread-end`, `lock-wait`).
   `lock-acquire`/`lock-release` steps come from comparing each thread's held monitors with the
   previous step. Each step reads the event thread's user frames (top 100) with locals and
   `this`, every shown thread's state, held monitors and awaited monitor, and new output.
5. Heap: objects reachable from those frames, from user classes' static fields and from monitors
   (at most 400 expanded per step, depth 16; 128 inside render-hinted internals). Ids are `@1, @2, ...` in order of first sight,
   statics are `@static:<class>`, so traces are identical run to run.
   - User objects show their own fields (plus `name`/`ordinal` for enums, `message` for
     exceptions). Strings, boxed values, arrays (first 100 elements; `fields.length` when cut) and
     lambdas (captured values) have their own kinds.
   - JDK objects are **summarised**: lists, sets, queues and deques list their `elements` (plus
     `fields.size`); maps put entries in `fields` keyed by the key's text (an object key shows as
     its heap id); `renderHint` is the class name. `StringBuilder` shows `text`, atomics and
     `Optional` show `value`, other JDK objects only their class.
   - `renderHints: ["java.util.HashMap"]` sends the real internals of that class (and of the JDK
     objects inside it: `table`, nodes, `size`, ...) for renderers (J12).
   - **String pool**: a breakpoint on every `java.lang.String` constructor records which strings
     were built at run time (`new String`, concatenation, `toString`, ...). The JVM makes
     literals without a constructor, so `interned` is true exactly for strings no constructor
     built. Known gap: `s.intern()` of a string that was not yet in the pool still shows `false`.
6. Diffs: a step carries only the event thread's new stack, changed heap objects (whole object)
   and the thread list when it changed. Every 500th step is a snapshot of the replayed state.
   Objects are never removed (the player greys out unreachable ones).
7. Stop on exit, time limit, step limit or output limit; kill the child; delete the temp folder.

Tracing a test (`traceTest`) uses `child/TestMain single`, which runs the test method directly
(`@BeforeAll`, new instance, `@BeforeEach`, test, `@AfterEach`, `@AfterAll`) instead of through
the JUnit engine, so the trace shows only the test's code and stays fast. A failed assertion ends
it with outcome `exception`.

## Safety

The runner is for your own code on your own computer. It binds to 127.0.0.1 only, refuses
non-loopback peers, refuses a `Host` header that isn't localhost (DNS rebinding) and any
`Origin` that isn't a `localhost`/`127.0.0.1` page (CORS is allowed for those), and only accepts
JSON bodies. Each run is a separate JVM in a temp folder that is deleted afterwards, with time,
step, output and heap limits. It does **not** sandbox malicious code: don't paste untrusted code.

## Tests

- `GoldenTraceTest`: each folder in `src/test/resources/golden/` (`files/`, `meta.json`,
  `trace.json`) is traced again and must match the committed `trace.json` exactly. After an
  intended change: `mvn test -Dgolden.update=true`, then review the diff. The same files are
  parsed with the app's full `TraceSchema` by `apps/javalab/src/core/trace-json-schema.test.ts`.
- Every trace a test records is validated against `src/test/resources/trace.schema.json`, the
  JSON Schema exported from `apps/javalab` (`pnpm --filter @repo/javalab schema:trace`
  refreshes it; a Vitest test fails when it is stale).
- `TraceBehaviourTest` (limits, stdin/args, threads, deadlock, render hints, snapshots, temp
  cleanup), `TestServiceTest`, `CompileAndBytecodeTest`, `ServerTest` (HTTP, CORS, Host/Origin).

## Layout

```
runner/
  pom.xml, start.sh
  src/main/java/javalab/runner/
    RunnerMain, http/RunnerServer        HTTP server, routing, safety checks
    compile/                             in-memory javac, /compile
    trace/                               Tracer (JDI), HeapWalker, TraceRecorder, /trace
    junit/TestService                    /test
    bytecode/BytecodeService             /bytecode
    child/TraceMain, child/TestMain      entry points copied into each child JVM (JDK/JUnit only)
  src/test/java/...                      JUnit 5 tests (support/JsonSchema = small validator)
  src/test/resources/trace.schema.json   exported from apps/javalab
  src/test/resources/golden/<name>/      golden fixtures
```
