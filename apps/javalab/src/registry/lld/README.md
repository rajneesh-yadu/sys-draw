# registry / lld

LLD problems: requirements, clarifying questions, guided steps, starter code, visible/hidden tests, rubric, follow-ups, reference solutions.

- **Depends on:** registry.
- **Public API:** `index.ts` only.
- **Status:** `parking-lot` complete (J15): starter, visible/hidden/concurrency tests, 3
  follow-ups, 2 reference solutions with per-follow-up changes. Folder layout in
  docs/LLD-WORKFLOW.md "Implementation"; `javaFilesUnder` loads the sub-folders. Both references
  pass every test at every stage and score 100 (`app/problems.runner.test.ts` with a runner).
- **J19a:** `vending-machine` (State; no concurrency tests: one customer at a time; 2 refs),
  `logger` (Strategy formats, appender chain, async Decorator follow-up; 1 ref), `lru-cache`
  (HashMap + doubly linked list vs LinkedHashMap; manual entity/relationship/pattern steps; 2
  refs), `library` (Facade over repositories, MembershipPolicy Strategy, holds for reservations;
  rubric checks `rule.god-class`; 1 ref). Each has 2 follow-ups.
- **Tests for every problem:** `app/lld.catalog.test.ts` (no runner: steps in order, starter with
  TODOs, ≥3 visible / ≥8 hidden tests, ≥2 follow-ups with tests, references cover every follow-up,
  every automatic step done and 100/100 with a passing fake runner, no error-level finding at
  any stage) and `app/problems.runner.test.ts` (real runner: the starter fails every hidden test;
  every reference passes every test at every stage and ends at 100/100).
- **Built in:** J03 (parking lot requirements), J15, J19a.
- **Registry ids:** `lld.<id>`.
