# JavaLab — Modes and review rules

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Modes and review rules

JavaLab reuses the platform's `ModeController` from SysDraw and adds two Java-specific modes: Predict and Refactor.

| Mode       | What you do                                                                                                                                          | Success                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Learn      | Play a lesson: code + trace + narration, pausing at predict points                                                                                   | Lesson quiz passed                          |
| Sandbox    | Write any Java, see the diagram, run and trace it                                                                                                    | None; free play                             |
| Guided LLD | Work through an LLD problem's nine steps with hints                                                                                                  | Each step's check passes                    |
| Interview  | Same problem, 45-minute timer, no hints, follow-ups arrive at set times                                                                              | Rubric score                                |
| Debug      | Get code with a hidden bug (NPE, broken `equals`/`hashCode`, ConcurrentModificationException, deadlock, memory leak, wrong pattern) plus its symptom | Failing test now passes                     |
| Predict    | Read a snippet, choose the output or next state, then watch the trace                                                                                | Correct answer; streak tracked              |
| Refactor   | Turn given code into a pattern ("replace this switch with Strategy") while keeping tests green                                                       | Tests pass and the target rule is satisfied |

Progress (attempts, scores, time, weak topics) is stored locally and shown on a Progress page, shared with SysDraw's.

**Initial review rules (on the CodeModel)**

| Rule                    | Principle     | Detects                                                                                | Suggests                           |
| ----------------------- | ------------- | -------------------------------------------------------------------------------------- | ---------------------------------- |
| switch-on-type          | OCP           | `switch`/`if-else` chains on a type field or `instanceof`                              | Strategy, polymorphism             |
| god-class               | SRP           | Too many methods/fields, low cohesion (LCOM), many unrelated dependencies              | Split by responsibility            |
| refused-bequest         | LSP           | Override that throws `UnsupportedOperationException` or empties the parent's behaviour | Rethink the hierarchy, composition |
| fat-interface           | ISP           | Interface whose implementers leave several methods empty                               | Split the interface                |
| new-in-high-level       | DIP           | Service class creating concrete repositories/clients with `new`                        | Constructor injection              |
| public-mutable-field    | Encapsulation | Non-final public fields, getters returning internal mutable collections                | Private fields, unmodifiable views |
| equals-without-hashcode | Java          | `equals` overridden without `hashCode` (or the reverse)                                | Implement both, or use a record    |
| mutable-static-state    | Java          | Non-final static fields mutated by instance methods                                    | Instance state, DI                 |
| unsafe-singleton        | Java          | Lazy singleton without synchronisation                                                 | Holder idiom or enum               |
| inheritance-for-reuse   | OOP           | Deep hierarchy (> 3) or subclass using few parent methods                              | Composition                        |
| anemic-domain           | OOP           | Entities with only getters/setters and all logic in one service                        | Move behaviour to entities         |
| catch-all-exception     | Java          | `catch (Exception e)` swallowing errors                                                | Specific exceptions, rethrow       |

**Pattern detection** recognises roles structurally: an interface with several implementations injected into a class that calls it (Strategy), a class holding a list of listeners and calling them (Observer), a private constructor with a static instance (Singleton), a class wrapping the same interface it implements (Decorator/Proxy). It is a heuristic and labels its confidence.

## Review implementation notes (J14)

- **Where it runs.** `BoardModelProvider` runs `rules.reviewModel(model)` in a `useMemo` on every
  CodeModel change (the parser already debounces/coalesces), so findings follow typing. The rule
  checks are pure functions in registry entries; one throwing rule is logged and skipped.
- **Rules** live in `src/registry/rules/<slug>/` with failing/passing fixtures; the exact
  heuristics are tabled in `src/rules/README.md`. Severities: `error` for
  equals-without-hashcode and unsafe-singleton; `info` for inheritance-for-reuse and
  anemic-domain; `warn` for the rest. The LLD rubric's `rules:no-errors` counts error findings
  (`rules.errorFindings`).
- **Body facts.** Rules that need code inside methods (switches, catches, field writes, lazy
  init…) read `MethodModel.body`, computed by the parser (DATA-MODEL.md "Body facts").
- **Findings panel** (bottom drawer, Findings tab; the tab shows the count coloured by the worst
  severity): rule title, principle, message, `File.java:line` button that selects the code,
  and "Why it matters and how to fix it" (explain, fix hint, suggested pattern from the registry).
- **Patterns** (same tab, right column): name, roles, confidence chip, evidence, and "Show on
  diagram", which colours the roles on the class diagram (also from the diagram's "Patterns"
  selector); types without a role are dimmed and a legend says it is a heuristic. Boxes also
  carry a badge with the number of findings on that type.
- **Calibration (J15).** `god-class` no longer counts enums, records and exceptions as
  dependencies (a parking lot returning tickets and receipts is not a god class), and
  record-style accessors (`id()` returning the field `id`) count as accessors in every rule that
  uses `accessorOf`, like `getId()`.

## Modes implementation notes (J20)

- Controllers live in `src/modes/controllers` (see src/modes/README.md for the full table). They
  are pure and derive their state from the board; changes go through effects the app performs.
- **Learn** opens the lesson's recorded trace by itself and shows the narration of the current
  step; `predict-output` quizzes are predict points before playing, the other quizzes open at
  the end of the trace. Patterns open in Learn too (their example and trace; success = played to
  the end).
- **Predict** uses one board and walks the questions; streaks come from the recorded attempts.
- **Debug** ships 10 items (`src/registry/debug`), one per bug kind: NPE, equals/hashCode,
  ConcurrentModificationException, deadlock, memory leak, wrong pattern (Singleton holding
  per-use state), race condition, String identity, Integer cache, mutable hash key. The board's
  code is judged against the registry's tests, never the board's copies.
- **Refactor** uses the J18 exercises: keep-green tests visible, goal tests sent hidden, design
  checks (`rule.*` no findings, `pattern:*` detected with ≥ medium confidence) live on the code.
- **Interview**: 45 minutes, follow-ups at 20/28/36 min (`interviewSchedule`), auto-finish at
  time-up, score = rubric total at the finish. Switching a Guided board to Interview starts the
  clock on the same board; a fresh interview starts from the mode picker (board "Interview: …").
- **Mode switcher** (header): a mode that fits the board switches in place (Sandbox always;
  Guided/Interview on problem boards; practice modes on boards of their kind); otherwise a picker
  lists what the mode can start on. Lessons and patterns in the palette open in Learn.
- **Progress** is stored per attempt in localStorage `javalab.progress` with the platform progress
  store (subject kinds widened to `pattern`, `quiz`, `debug`); the Progress page also shows
  SysDraw's attempts from `sysdraw.progress`.

## Question bank, practice sets and shortcuts (J21)

- **Bank:** 150 stand-alone quizzes in `registry/quizzes/` (see its README). Predict lists them
  after the lesson quizzes; a bank quiz without code shows its lesson's code and trace.
- **Random practice set by topic:** the Predict picker has a "Random practice set" box (topic or
  All topics, 5/10/20 questions). The set is drawn with Fisher–Yates (`drawPracticeSet`, random
  source injectable via `createModeServices({ random })`), stored on the board as
  `practice.set`, and walked by "Next". The panel shows "question 3 of 10 · 2 right so far";
  when every question is answered it shows the score, the questions missed with links to their
  lessons (open in Learn), and "New set on <topic>". Every answer is still a normal Predict
  attempt (streaks, Progress page). Picking a single question that is not in the set leaves it.
- **Lesson links:** after an answer, "Explained in the lesson: …" opens the lesson in Learn
  (effect `open-lesson`).
- **Keyboard shortcuts** (`app/shell/shortcuts.ts`, data in `SHORTCUTS`; `?` or the header's
  "Shortcuts" button lists them): Ctrl/⌘+Enter run, +Shift trace, +Alt test; F8 / F7 / Shift+F8
  step over / into / out, Shift+F7 step back, F9 / Shift+F9 to the next / previous breakpoint,
  Alt+P play (IntelliJ's debugger keys; F11 belongs to the browser); Ctrl/⌘+J drawer, Alt+1…7
  drawer tabs, `/` palette search; Predict: 1–9 answer, N next / new set. Run, player and layout
  keys work inside the editor (the window listener runs in the capture phase); the others only
  outside text fields; nothing fires while focus is in a modal dialog. A handler that does not
  apply returns false and the key goes on (F8 stays Monaco's "next problem" with no trace open).
  **Layout keys (J22):** Ctrl/⌘+\ both side docks, Ctrl/⌘+Alt+←/→ left / right dock,
  Ctrl/⌘+Alt+↑/↓ adjust the Coding | Workflow split, Ctrl/⌘+Alt+0 restore it, Ctrl/⌘+Shift+←/→
  move the focused drawer tab. These are `whileTyping: false`, so unlike Ctrl/⌘+J and Alt+1…7
  they never fire in the editor or another text field. See VIEWS.md "Workspace layout controls".
