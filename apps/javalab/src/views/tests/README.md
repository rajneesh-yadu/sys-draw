# views / tests

JUnit results from the runner's `/test`: pass / fail / error, hidden badge, duration, failure
message, and a **Trace** button on failing visible tests (replays that one test in the player).

- **Depends on:** core.
- **Public API:** `index.ts` only (`TestsView`, `testRef`, `TestRow`).
- **Status:** Built in J10. J15 adds hidden tests, rubric and the problem view around it.
