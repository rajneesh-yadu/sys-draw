# runner-client

Calls the local Java runner (127.0.0.1:7071, runner/README.md): status, compile, trace, test,
bytecode; and the recording helper behind `pnpm javalab:record`.

- **Depends on:** core (and the platform's `safeParseReadable`).
- **Public API:** `index.ts` only.
- **Status:** Built in J10. Pure TS (no React): the app wires it into the UI.

## API

- `createRunnerClient({ baseUrl?, fetch?, healthTimeoutMs? }) → RunnerClient` with `health`,
  `compile`, `trace`, `test`, `bytecode`. Each takes an optional `AbortSignal` and validates the
  answer (traces with the app's `TraceSchema`). Failures are `RunnerError` with `kind`:
  `offline` (nothing answered — message names `pnpm runner`), `http` (the runner's own `{ error }`
  message), `invalid-response` (version mismatch), `aborted`.
- `createRunnerMonitor(client, { onlineIntervalMs = 10 s, offlineIntervalMs = 3 s, timer? })` —
  polls `/health`; `getStatus()` / `subscribe()` / `start()` / `stop()` / `check()` /
  `reportOffline()`. State: `checking | online | offline`.
- `toEditorDiagnostics(runnerDiagnostics) → { diagnostics, global }` — compiler messages as
  `Diagnostic` (`source: 'compiler'`; the runner's exclusive `endColumn` becomes inclusive);
  messages with no file/line go to `global`. `diagnosticSummary(list)` → "2 errors, 1 warning".
- `splitTestFiles(files) → { code, tests }` / `isTestFile(file)` — a test is `*Test.java` or
  `*Tests.java` that mentions `org.junit`. `/compile` and `/trace` get only `code`.
- `recordTrace(client, files, { mainClass?, javaVersion?, limits?, renderHints? })` → a trace with
  `source: 'recorded'` (refuses code that doesn't compile); `traceJson(trace)` → file text.
- Constants: `DEFAULT_RUNNER_URL`, `RUNNER_START_COMMAND` (`pnpm runner`).
- Schemas: `RunnerHealthSchema`, `RunnerDiagnosticSchema`, `CompileResponseSchema`,
  `TestResponseSchema` (results are `TestResult` + `className`/`methodName`),
  `BytecodeResponseSchema`.

## Recording traces

```sh
pnpm runner                                                  # in one terminal
pnpm javalab:record apps/javalab/src/registry/lessons/core/pass-by-value
pnpm javalab:record lessons/core          # a parent folder: everything under it
pnpm javalab:record --all                 # every trace the registry names
pnpm javalab:record --all --dry-run       # list only
```

Folders may be given from the current directory or relative to `src/registry`. The script
(`apps/javalab/scripts/record.mjs`) loads `src/app/record/cli.ts` through Vite so it reads the real
registry: lessons record their `files`, patterns their `example`, quizzes their `files`. It writes
`trace.json` beside `entry.ts`, formatted with prettier. **Narration is keyed by step number**:
after re-recording, check each lesson's `narration` against the new steps.
