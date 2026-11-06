# problems

LLD problem engine (J15): test runs, step checks, rubric scoring, follow-up diffs, reference
stages, noun extraction, and the guided panel / start screen components.

- **Depends on:** core, registry, runner-client, rules. Pure logic takes the parsed `CodeModel`
  and review as input (the app parses); components get everything through props.
- **Public API:** `index.ts` only.
- **Built in:** J15. See docs/LLD-WORKFLOW.md "Implementation".

## API

- `files.ts` — `changedFiles(before, after) → { changed, added, deleted }` (code only, whitespace
  ignored), `touchedCount`, `overlayFiles`, `referenceStages(problem, solution)` (base, then one
  stage per follow-up with its changes), `sameCode`, `testClassOf`.
- `tests.ts` — `testGroups(problem, progress)` (visible, hidden, concurrency, started
  follow-ups), `problemTestRequest(problem, progress, files, javaVersion, skip?)`,
  `groupResults(problem, progress, results)`, `allPass`, `groupOfFile`,
  `uncompiledFollowUps(problem, progress, errorFiles)`, `notCompiledResults`.
- `progress.ts` — `newProgress`, `problemBoardFiles` (starter + visible tests), `isStarterCode`,
  `changedAnswers`, `nextFollowUp`, `followUpWindow`.
- `evaluate.ts` — `ProblemInputs` (problem, progress, files, snapshots, model, findings,
  patterns) → `checkStep` / `checkSteps` (`{ done, detail, missing }`), `scoreRubric` (items with
  fraction, points, status, label, detail; total out of 100), `followUpStatus`, `runGroups`,
  `runIsStale`.
- `nouns.ts` — `extractNouns(texts)`, `highlightNouns(text)`, `singular`: a stop-word heuristic
  with compounds ("parking spot", "display board").
- Components: `ProblemStart` (+ `Requirements`), `ProblemPanel` (+ `ListEditor`, `NounHelper`,
  `Rubric`).

The app owns the store actions (`startProblem`, `updateProblem`, `confirmAnswers`,
`startFollowUp`), `runProblemTests`, the right-column wiring and the reference comparison
dialog (it needs the model and diagram modules).
