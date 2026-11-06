# editor

Monaco multi-file editor: file tree, tabs, diagnostics markers, current-step highlight, breakpoints.

- **Depends on:** core, platform.
- **Public API:** `index.ts` only.
- **Built in:** J04.

## Pieces

| File                         | What                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CodeEditor.tsx`             | Main component: file tree, open-file tabs, Undo/Redo, Monaco, status line. Fully controlled: files, diagnostics, breakpoints and `currentStep` come in as props; every change goes out as a callback returning `DispatchResult` (the app turns them into undoable board commands).                                                                                                                                                        |
| `FileTree.tsx`               | Packages as folders. `+` adds a file (type `Name`, `pkg/Name` or `pkg.Name`), ✎ / double-click renames (may move to another package), × deletes. Error count per file.                                                                                                                                                                                                                                                                    |
| `monaco/MonacoView.tsx`      | The Monaco surface, loaded with `React.lazy` (own ~4 MB chunk). One Monaco model per board file (`inmemory://board/<boardId>/<path>`) so each file keeps cursor and text undo; models of deleted/renamed files are disposed. Prop changes are applied with `pushEditOperations`, so board undo or (later) diagram edits don't wipe Monaco's undo stack. Glyph-margin / line-number click toggles a breakpoint; Cmd/Ctrl+S calls `onSave`. |
| `monaco/setup.ts`            | Monaco from the bundle (never a CDN): `editor.api` + standard features + the Java grammar, one editor worker.                                                                                                                                                                                                                                                                                                                             |
| `monaco/MonacoView.stub.tsx` | Textarea test double, swapped in for every unit test by `src/test/setup.ts`. Exposes markers/decorations as `data-*` attributes.                                                                                                                                                                                                                                                                                                          |
| `decorations.ts`             | Pure: `markersFor(diagnostics, path)`, `decorationsFor(path, breakpoints, step)`, `toggleBreakpoint`, `errorCounts`.                                                                                                                                                                                                                                                                                                                      |
| `paths.ts`                   | Pure: `buildFileTree`, `normalizeNewPath`, `pathProblem`, `newFileContent`, `packageOf`, `typeNameOf`, `folderOf`.                                                                                                                                                                                                                                                                                                                        |
| `java-text.ts`               | Pure lexical helpers: `scanJava`/`maskJava` (code vs comments/literals/text blocks), `renameTypeInFile`, `setPackage`, `declaredPackage`.                                                                                                                                                                                                                                                                                                 |
| `format.ts`                  | `formatJava`: re-indent by bracket depth (4 spaces), trim trailing spaces, one blank line max, final newline; never touches comment/string/text-block contents. Idempotent. Used on save.                                                                                                                                                                                                                                                 |

## APIs for later sessions

- **Diagnostics (J05, J10):** pass `Diagnostic[]` (core schema) as `diagnostics`; markers update per file.
- **Player (J08):** pass `currentStep: { file, line }`; the file opens in a tab, the line is highlighted and scrolled into view.
- **Breakpoints:** read from `CodeBoard.breakpoints`; the player only needs the board.
- **Diagram links (J06):** `reveal: { file, range, nonce }` opens the file and selects the range
  (Monaco end column is `range.endColumn + 1`) every time `nonce` changes; `onCursor(path, line)`
  reports caret moves. The test stub exposes the selection as `data-select` and reports
  `select` events as cursor moves.
