# modes

Learn, Sandbox, Guided LLD, Interview, Debug, Predict, Refactor — controllers on the platform
`ModeController` (J20), the host that runs them, practice helpers, weak topics and the mode UI
(panels, switcher, picker, Progress page).

- **Depends on:** everything above, via index.ts (core, registry, model, rules, problems,
  runner-client, views…), and the platform modes/progress kits.
- **Public API:** `index.ts` only.
- **Built in:** J20.

## How it fits

```
board + CodeModel + review + player + attempts + clock ──▶ ModeContext
ModeContext ──▶ controller hook (pure) ──▶ state { …, effects[] }
host: publish state to the platform mode store (panels read it)
      perform effects (the app: store actions, trace loads, test runs)
      record the attempt in the progress store
```

- **Controllers** (`controllers/*.ts`, one `defineMode` default export each, auto-discovered by
  `registry.ts`) derive their whole state from the board, so a reload or a board switch needs
  nothing in memory. What must change is asked for as an effect (`types.ts` `ModeEffect`);
  derived effects (`complete`, `reached`, `start-follow-up`, `finish-interview`) are idempotent
  because they are derived from what is saved.
- **Host** (`host.ts`): one session per board + mode + item (`sessionKey`); `sync` on any context
  change (`onSimResult` when a run's timestamp changed), `tick` about once a second, `act` for
  panel actions. Attempt ids are `attemptIdOf(board, mode, subject, startedAt)`; an attempt is
  recorded once it lasts `MIN_ATTEMPT_MS` or finishes, re-recorded when anything but the duration
  changes or every 10 s, and once completed it keeps its completion and score.
- **App side** (`app/workspace/mode-services.ts`): `ModeDriver` performs the effects;
  `ModeHostRunner` feeds it from React; `runPracticeTests` runs Debug/Refactor tests.

| Mode       | Board                                               | Success (isComplete)                                              | Score                       |
| ---------- | --------------------------------------------------- | ----------------------------------------------------------------- | --------------------------- |
| Learn      | `practice` lesson / pattern; trace opens itself     | every lesson quiz right (no quiz, or a pattern: trace to the end) | % right first time          |
| Sandbox    | any                                                 | never                                                             | — (nothing recorded)        |
| Guided LLD | `problem` (J15)                                     | every step check passes                                           | rubric (once tested)        |
| Interview  | `problem` + `problem.interview` (45 min schedule)   | finished (button or time up)                                      | rubric at the finish        |
| Debug      | `practice` debug: buggy code + the item's tests     | registry tests all pass on the current code                       | 100 − 20 per hint (min 40)  |
| Predict    | `practice` quiz; one board, "Next question" reloads | answered                                                          | 100 first try right, else 0 |
| Refactor   | `practice` refactor: starter + keep-green tests     | keep-green + goal (hidden) pass and every design check holds      | 100 − 20 per hint (min 40)  |

- **Learn predict points:** a lesson's `predict-output` quizzes are asked before playing; the
  others open once the player reached the last step (`practice.furthestStep`).
- **Predict:** items = every lesson quiz with options (lesson code and trace) + stand-alone
  quizzes with files. Streak = first-try right answers in a row over recorded Predict attempts
  (unfinished attempts don't break it). "Next" picks the next question never answered right
  first time.
- **Interview:** follow-ups arrive at 20, 28, 36 … minutes (never in the last 5); the host starts
  them through `startFollowUp`, so the rubric's file-change checks work as in Guided. Hints, the
  reference comparison and manual follow-up starts are hidden until it is finished.
- **Weak topics** (`topics.ts`): every subject has a topic (lesson track, `patterns`, `lld`, a
  debug item's `topic`); strength = mean best score of the subjects tried (finished without a
  score = 100, unfinished = 0); weak below 70, with the first item of the topic not yet done well
  as the suggestion.
- **Progress page:** JavaLab's attempts (`javalab.progress`), streak, weak topics, a table per
  item, and SysDraw's attempts read from `sysdraw.progress` (same platform format) — one page for
  both apps.

## Tests

`modes.test.ts` (controllers, host, timing, streaks, topics), `app/shell/Modes.test.tsx` (every
mode end to end in the shell with a fake runner and clock), `app/debug.*.test.ts` (debug items).
