# diagram

UML class diagram of the CodeModel on React Flow (`@xyflow/react`), auto-layout with elkjs.
Object diagram (J08) and diagram-to-code edits (J07) come later.

- **Depends on:** core, model, platform.
- **Public API:** `index.ts` only.
- **Built in:** J06 (class diagram). J07 adds editing, J08 the object diagram.

## Pieces

| File                         | What                                                                                                                                                                                                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uml.ts`                     | Pure view model: `buildView(model, filter)` → boxes (stereotype, italic name, members as `+ park(v: Vehicle): int`) and lines; `findAtCursor`, `lineTarget`, `headerRange`; `boxSize` estimates.                                                    |
| `notation.ts`                | UML line notation per relation kind (`NOTATION`) and floating-line geometry (`borderPoint`, `floatingEnds`, `parallelOffsets`).                                                                                                                     |
| `layout.ts`                  | elkjs (lazy chunk, ~1.4 MB). `layoutNewTypes` lays out only boxes without a saved position and puts them below the existing ones; `layoutAll` for the Auto layout button. Layered, top-down; supertypes above subtypes; packages as compound nodes. |
| `ClassDiagram.tsx`           | The React Flow canvas: controlled by `model`, `layout`, `cursor`; emits `onLayoutChange(patch)` and `onReveal({ file, range })`. Toolbar: package filter, Dependencies toggle, Collapse/Expand all, Auto layout.                                    |
| `UmlNode.tsx`                | The class box (and the dashed package frame). Static members underlined, abstract italic; rows and the name are buttons that reveal code; ▾/▸ collapses (saved in the layout).                                                                      |
| `UmlEdge.tsx`, `Markers.tsx` | Straight floating lines with SVG `<marker>` ends (normal + highlighted set per diagram instance); field name in the middle, multiplicities near the ends.                                                                                           |
| `frames.ts`                  | Package frames from the current node positions (follow boxes while dragging).                                                                                                                                                                       |

## Notation

| Relation    | Line   | End                                  |
| ----------- | ------ | ------------------------------------ |
| inheritance | solid  | hollow triangle at the supertype     |
| realization | dashed | hollow triangle at the interface     |
| composition | solid  | filled diamond at the whole (source) |
| aggregation | solid  | hollow diamond at the whole (source) |
| association | solid  | open arrow at the target             |
| dependency  | dashed | open arrow at the target             |

## Rules

- Only the layout is saved (board `layouts`, keyed by FQN: `x`, `y`, `collapsed`). Not part of
  undo history. Filters are view state and reset when the board changes.
- Boxes without a saved position are not drawn until elk has placed them (one async step).
- Nodes declare `initialWidth/initialHeight` and static `handles`, so lines draw before (and,
  in jsdom tests, without) DOM measurement. Tests polyfill `ResizeObserver`/`DOMMatrixReadOnly`
  in `src/test/setup.ts`.
- Multiplicity is shown exactly as the model gives it (J05 rules: collections → `0..*`).
