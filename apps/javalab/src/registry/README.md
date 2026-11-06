# registry

Registry entries: lessons, patterns, LLD problems, rules, renderers, quizzes. One folder per item (`entry.ts` + `files/*.java` + `trace.json`).

- **Depends on:** core, platform registry kit.
- **Public API:** `index.ts` only.
- **Status:** Empty. J03 adds `defineLesson`/`definePattern`/`defineLldProblem`/`defineRule`/`defineRenderer`/`defineQuiz` and folder discovery.
- **Built in:** J03.
