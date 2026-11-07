# JavaLab — LLD workflow

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## The LLD workflow: "design a car parking lot"

Every LLD problem follows the same nine steps an interviewer expects; Guided mode walks you through them, Interview mode times them, and the app checks each step with something concrete.

1. **Clarify requirements.** The app lists clarifying questions with default answers you can change: how many floors, which vehicle types (bike, car, truck, EV), spot sizes, hourly vs flat pricing, multiple entry/exit gates, payment methods. Your answers set which hidden tests apply.
2. **Actors and use cases.** Pick actors (Driver, Attendant, Admin, System) and use cases (park, unpark, pay, show free spots, add floor). Shown as a small use-case list you can edit.
3. **Find the entities.** A noun-extraction helper highlights nouns in the requirements (lot, floor, spot, vehicle, ticket, gate, payment, fee). You drag them onto the class diagram as candidate classes; the app creates empty Java classes.
4. **Relationships.** Draw them in UML: `ParkingLot` _composes_ `Floor` (1..\*), `Floor` _composes_ `ParkingSpot`, `Ticket` _associates_ `Vehicle` and `ParkingSpot`, `Car`/`Bike`/`Truck` _extend_ `Vehicle`. The code updates as you draw. A tip explains composition vs aggregation here.
5. **Behaviour and APIs.** Add method signatures: `Ticket park(Vehicle v)`, `Receipt unpark(Ticket t)`, `boolean canFit(Vehicle v)`. Rule checks flag misplaced responsibilities (e.g. fee calculation inside `ParkingSpot`).
6. **Apply patterns where they earn their place.** `FeeStrategy` (hourly, flat, weekend) via Strategy; `SpotAssignmentStrategy` (nearest, by floor); a `VehicleFactory`; `Observer` for display boards; discuss whether `ParkingLot` should be a Singleton (and why dependency injection is usually better). The app shows the pattern overlay on your diagram.
7. **Implement and run.** Fill in the methods; run the visible JUnit tests. Click a failing test to trace it and watch which object held the wrong state.
8. **Concurrency.** A hidden test parks 100 cars from 8 threads; without synchronisation two cars get the same spot. The threads view shows the race; you fix it with a lock per floor or an atomic spot claim, and compare the options.
9. **Extend.** Follow-up prompts arrive one at a time: "add EV charging spots", "add monthly passes", "add a new vehicle type". The rubric checks how many existing classes you had to modify: a good design adds new classes instead (Open/Closed).

**Scoring (rubric example)**

| Check                                                                  | Weight |
| ---------------------------------------------------------------------- | ------ |
| Hidden functional tests pass                                           | 40%    |
| Concurrency test passes                                                | 15%    |
| Follow-up "new vehicle type" needs changes in at most 2 existing files | 15%    |
| No error-level rule findings (SRP, OCP, encapsulation)                 | 15%    |
| Strategy used for pricing (or an equivalent extensible design)         | 10%    |
| Clarifying questions answered before coding                            | 5%     |

At the end, the app shows your design next to one or two reference solutions with notes on the trade-offs, so you can explain your choices the way an interviewer wants to hear them.

## Implementation (J15)

- **Content** is one registry folder per problem: `entry.ts` + `files/starter`, `files/visible`,
  `files/hidden`, `files/concurrency`, `files/followups/<id>`, `files/reference/<name>/base` and
  `files/reference/<name>/followups/<id>` (what each follow-up adds or replaces). Load sub-folders
  with `javaFilesUnder(glob, 'files/hidden')`.
- **The starter is the test contract**: the classes and signatures the tests call, with `TODO`
  bodies, and the clarified rules written in the main class's Javadoc. Everything else is the
  user's design. The starter must compile and fail every hidden test.
- **Start screen** (palette → LLD): requirements and the clarifying questions with their defaults
  (selects when the question has `options`). "Confirm answers and start" = clarified before
  coding; "Skip questions" starts without. Answers differing from the default are recorded and
  flagged: the hidden tests always check the defaults. Answering later counts as `after-coding`
  once the code differs from the starter.
- **Board**: starter + visible tests, mode `guided-lld`, `problem` progress. The right column
  becomes the guide (steps with live checks, hints one at a time, step helpers: actors/use-case
  editor, noun helper that creates classes, pattern overlay button, test groups, follow-ups),
  the rubric, and the reference comparison.
- **Run problem tests** sends the board's code (its own test files left out) with the problem's
  copies of the visible tests and started follow-up tests (visible) and the hidden + concurrency
  tests (hidden), 30 s limit. If the only compile errors are in follow-up tests (they name classes
  not written yet), it runs again without them and reports those as `Class.(does not compile)`.
- **Follow-ups** start one at a time: snapshot of the code, then the follow-up's tests are added
  to the board. `followup-files:<n>[:<id>]` counts existing code files changed or deleted between
  that snapshot and the next follow-up's snapshot (or now); new files and tests don't count. It
  scores only once the follow-up's tests pass.
- **Rubric** items are `pass | partial | fail | pending` (pending = tests not run / follow-up not
  started); tests give partial credit (passed / total).
- **Optional parts (J19):** a problem without shared state (vending machine) has no
  `tests.concurrency` and no `concurrency` step; the catalog test requires the two to go
  together. Steps whose answer is a judgement rather than a named class (LRU cache: which
  structures, compose vs extend) use `check: { kind: 'manual' }`. A step check or rubric item
  may name a rule (`no-findings: ['rule.god-class']`, rubric `rule.god-class`) when the lesson is
  a responsibility split rather than a pattern.
- **Concurrency tests must fail an unsynchronised version.** Check by stripping the reference's
  locks: with 2 cores a plain ArrayList sink rarely loses lines, so the logger test uses a sink
  that detects two threads inside it (and yields half-way to make overlap likely).
- **Reference comparison**: your class diagram (tests left out) next to the reference's at the
  stage matching your progress, trade-off notes per stage, files the reference changed per
  follow-up, classes only one side has, "open as a board".
