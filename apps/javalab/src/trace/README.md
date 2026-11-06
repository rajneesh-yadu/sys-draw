# trace

Trace player: state rebuild from snapshot + diffs, stepping, breakpoints. Pure TS (no React).

- **Depends on:** core.
- **Public API:** `index.ts` only.
- **Status:** Built in J08. See docs/TRACE-AND-RUNNER.md "Player implementation notes (J08)".

| Export                                                                                                                              | Does                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prepareTrace(trace)`                                                                                                               | One pass: snapshot indices, per-step stack depth / top method, stdout offsets                                                                                                       |
| `stateAt(prepared, i, from?)`                                                                                                       | Immutable `ExecState` at step `i` (nearest snapshot, or forward from `from`)                                                                                                        |
| `collectableOf(heap, stacks, threads, returnValue?)`                                                                                | Heap ids nothing reaches (greyed in views)                                                                                                                                          |
| `stepOverTarget`, `stepOutTarget`, `continueTarget`, `reverseContinueTarget`, `nextCallTarget`, `isBreakpointHit`, `breakpointKeys` | Where each command lands                                                                                                                                                            |
| `TracePlayer`                                                                                                                       | Current step + commands (`seek`, `stepInto/Back/Over/Out`, `continue`, `reverseContinue`, `runToCall`, `play/pause/toggle`, `setSpeed`, `setBreakpoints`), external store for React |
| `compareHeapIds`                                                                                                                    | `@2` before `@10`; views sort heap objects with it so every step draws identically                                                                                                  |
