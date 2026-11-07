# registry / quizzes

The Java interview question bank (J21): predict-the-output, spot-the-bug and MCQ items. Lessons
keep their own predict quizzes inside their entry; this folder holds the stand-alone bank.

- **Depends on:** registry.
- **Public API:** `index.ts` only (discovery).
- **Built in:** J03 (discovery), J21 (150 items).
- **Registry ids:** `quiz.<slug>`, folder `quizzes/<slug>/`.

## One folder per question

```
entry.ts                 defineQuiz({ id, kind, lesson | topic, prompt, files?, options, answer,
                         explanation, trace? })
files/<pkg>/Main.java    the code (package = slug without dashes), when the quiz has code
trace.json               recorded with `pnpm javalab:record apps/javalab/src/registry/quizzes/<slug>`
```

- Link `lesson` (e.g. `lesson.core.string-pool`) whenever the lesson exists; otherwise set
  `topic` (the track). A quiz without code must link a lesson (Predict shows its code and trace).
- `answer` must be one of `options`, and for predict-output exactly what the program prints
  (without the final newline). Put the right option in any position.
- Spot-the-bug code may be about a compile error; then it has no trace.
- Two programs are not traced (too big to step through): `stack-overflow-catch`,
  `virtual-threads-many`.

## Checks

- `app/quizzes.catalog.test.ts` (no runner): 150+ items, all kinds, every written lesson linked,
  every quiz playable in Predict with the right topic, code parses, and every predict-output
  trace prints exactly the answer.
- `app/quizzes.runner.test.ts` (`JAVALAB_RUNNER_URL`): every quiz compiles (or is a compile-error
  spot-the-bug) and every predict-output program, traced or not, prints its answer in a fresh
  JUnit run.
