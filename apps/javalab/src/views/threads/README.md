# views / threads

Thread lanes, lock ownership and deadlock cycle highlight (J13).

- **Depends on:** core, trace, views (format helpers). Pure model in `model.ts`, React view in
  `ThreadsView.tsx`, lane colours in `colors.ts`, recorded examples in `fixtures/`.
- **Public API:** `index.ts` only.
- **Status:** Built in J13. Shown in the drawer's Threads tab; the memory view (J08) uses
  `waitForGraph` / `lockLabel` for its per-thread lock lines and monitor badges.

| Export                                                  | Does                                                                                                                              |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `threadsTimeline(trace)`                                | One pass → `{ steps, lanes, markers, deadlocks }`: state runs and "ran" runs per thread, lock events, deadlock spans              |
| `threadsAt(exec)`                                       | At one step: thread rows (state, top frame, holds, waiting for, deadlocked / stuck), lock rows ("who holds what"), wait-for graph |
| `waitForGraph(threads, heap?)`                          | Edges thread → thread (`lock` or `join`), `cycles`, `deadlocked`, `stuck`                                                         |
| `deadlockAt(timeline, step)`, `laneStateAt(lane, step)` | Lookups                                                                                                                           |
| `lockLabel(heap, id)`                                   | `Deadlock.accountA` (static field), `thread "worker-a"`, `Workers.class`, else `Buffer @2`                                        |
| `describeDeadlock(span, names, label)`                  | The banner sentence                                                                                                               |
| `ThreadsView({ trace, exec, onSeek? })`                 | Banner, legend, SVG lanes (click a lane or marker → `onSeek`), tables, wait-for graph                                             |
| `THREAD_EXAMPLES`, `loadThreadExample(id)`              | Recorded examples: deadlock, lock-ordering, lost-update, check-then-act, producer-consumer (lazy chunks)                          |

**Rules**

- Wait-for edges: a BLOCKED thread waits for the owner of `waitingOn`. A WAITING / TIMED_WAITING
  thread whose `waitingOn` is a live thread's Thread object (runner: Thread objects carry the
  thread name in `text`) is in `join()` and waits for that thread. A thread in `Object.wait()`
  has no edge (any thread may notify it). Each thread has at most one edge, so cycles are found
  by following edges; a cycle is a deadlock, and threads whose chain reaches a cycle are "stuck".
- The timeline recomputes the graph only on steps that carry `threads`; a deadlock span runs from
  the first step the cycle exists to the last.
- Lanes are drawn from `threads` lists, which the runner sends when something changes, so very
  short states (a 20 ms sleep) can be missed; "ran this step" ticks come from each step's
  `threadId` and are exact.
- Lock names come from the current step's heap, or the last step's heap when the monitor isn't
  allocated yet. Step numbers count from 0, like the player bar.
- Only Java monitors (`synchronized`, `wait`, `join`) show as locks; `java.util.concurrent` locks
  appear only as thread states (runner limitation).

**Fixtures:** `fixtures/<id>/files/demo/*.java` + `trace.json`, re-record with the runner on:
`node scripts/record-collection-fixtures.mjs --threads [id…]` (the deadlock gets a 4 s limit).
Recordings depend on scheduling: after re-recording, `threads.test.tsx` checks each still shows
its lesson (cycle, lost update, double booking, WAITING → BLOCKED → RUNNABLE).
