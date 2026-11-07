# registry

Registry entries: lessons, patterns, LLD problems, rules, renderers, quizzes, debug items (J20).
One folder per item,
discovered automatically: **adding a folder is all it takes** for an item to appear (palette,
lookups, tests). No list to edit anywhere.

- **Depends on:** core, platform registry kit.
- **Public API:** `index.ts` only. Entry files import `./kit` directly (relative path) instead,
  because `index.ts` runs discovery and would import them back.
- **Built in:** J03.

## Folder layout

| Kind (`define*`)                | Folder                            | Id                      |
| ------------------------------- | --------------------------------- | ----------------------- |
| lesson (`defineLesson`)         | `lessons/<track>/<slug>/entry.ts` | `lesson.<track>.<slug>` |
| pattern (`definePattern`)       | `patterns/<slug>/entry.ts`        | `pattern.<slug>`        |
| lldProblem (`defineLldProblem`) | `lld/<slug>/entry.ts`             | `lld.<slug>`            |
| rule (`defineRule`)             | `rules/<slug>/entry.ts`           | `rule.<slug>`           |
| renderer (`defineRenderer`)     | `renderers/<slug>/entry.ts`       | `renderer.<slug>`       |
| quiz (`defineQuiz`)             | `quizzes/<slug>/entry.ts`         | `quiz.<slug>`           |
| debugItem (`defineDebugItem`)   | `debug/<slug>/entry.ts`           | `debug.<slug>`          |

Inside a folder:

```
entry.ts            exactly one define*(...) export
files/<pkg>/X.java  Java sources (package folders, lower case); patterns use files/structure/,
                    files/example/, files/variants/<name>/ and files/refactor/{starter,
                    keep-green,goal,solution}/
trace.json          recorded trace (lessons, patterns, quizzes with a trace); path named by `trace`
                    (the J21 question bank: quizzes/README.md)
tests/              JUnit tests (LLD problems, J15)
files/{buggy,tests,solution}/   debug items (J20): the bug, its fixing JUnit tests, the fix
```

Load Java files with `javaFiles` (the glob options must be written inline — Vite only accepts
literals):

```ts
import { defineLesson, javaFiles } from '../../../kit';

export const myLesson = defineLesson({
  id: 'lesson.core.my-lesson',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  // …
});
```

## Checks (on load, collected into one `RegistryLoadError`)

- every entry validates against its Zod schema (readable message naming the entry);
- every `entry.ts` exports a `define*` entry of its folder's kind;
- the folder matches the id (`lesson.core.x` must be `lessons/core/x/entry.ts`), so one per file;
- ids are unique across kinds;
- every `trace` named (lesson, pattern, quiz, a lesson's predict quizzes) exists beside entry.ts.

`registry.test.ts` adds: every trace parses with `TraceSchema`, its `files` equal the lesson's
`files` / the pattern's `example`, narration steps exist in the trace, and every `related` /
`detect` / `suggestPattern` id resolves. So link only to entries that already exist.

## API

- `registry` — the discovered `JavaLabRegistry`: `get`, `require`, `has`, `kindOf`, `list`,
  `lessons()`, `patterns()`, `lldProblems()`, `rules()`, `renderers()`, `quizzes()`,
  `folderOf(id)`, `loadTrace(id, path?)` (lazy-loads and validates a trace.json).
- `buildRegistry(folders)` — the same from explicit globs (tests).
- `allPaletteItems(registry, 'lessons' | 'patterns' | 'lld')`, `filterPaletteItems(items, { query, group })`,
  `PALETTE_FILTERS` (track / category / level), `LESSON_TRACK_LABELS`, `PATTERN_CATEGORY_LABELS`.
- `recordingTargets(registry)`, `targetsUnder(targets, folder)`, `RecordingTarget` (J10).

## Seeds (J03)

`lesson.core.pass-by-value`, `pattern.strategy`, `lld.parking-lot` (requirements only),
`rule.switch-on-type` (stub, reports nothing). Their `trace.json` files were recorded with the
runner in J10 (`pnpm javalab:record --all`).

## Recording

`recordingTargets(registry)` lists every trace an entry names with the code it runs (lesson
`files`, pattern `example`, quiz `files`); `targetsUnder(targets, folder)` filters by folder. Used by
`pnpm javalab:record` (see src/runner-client/README.md).
