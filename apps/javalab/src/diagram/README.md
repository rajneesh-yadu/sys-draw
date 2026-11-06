# diagram

UML class diagram of the CodeModel on React Flow (`@xyflow/react`), auto-layout with elkjs.
Diagram edits become code edits (J07). The object diagram comes in J08.

- **Depends on:** core, model, platform.
- **Public API:** `index.ts` only.
- **Built in:** J06 (class diagram), J07 (editing). J08 adds the object diagram.

## Pieces

| File                         | What                                                                                                                                                                                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uml.ts`                     | Pure view model: `buildView(model, filter)` → boxes (stereotype, italic name, members as `+ park(v: Vehicle): int`) and lines; `findAtCursor`, `lineTarget`, `headerRange`; `boxSize` estimates.                                                                                      |
| `notation.ts`                | UML line notation per relation kind (`NOTATION`) and floating-line geometry (`borderPoint`, `floatingEnds`, `parallelOffsets`).                                                                                                                                                       |
| `layout.ts`                  | elkjs (lazy chunk, ~1.4 MB). `layoutNewTypes` lays out only boxes without a saved position and puts them below the existing ones; `layoutAll` for the Auto layout button. Layered, top-down; supertypes above subtypes; packages as compound nodes.                                   |
| `ClassDiagram.tsx`           | The React Flow canvas: controlled by `model`, `layout`, `cursor`; emits `onLayoutChange(patch)` and `onReveal({ file, range })`. Toolbar: package filter, Dependencies toggle, Collapse/Expand all, Auto layout.                                                                      |
| `UmlNode.tsx`                | The class box (and the dashed package frame). Static members underlined, abstract italic; rows and the name are buttons that reveal code; ▾/▸ collapses (saved in the layout).                                                                                                        |
| `UmlEdge.tsx`, `Markers.tsx` | Straight floating lines with SVG `<marker>` ends (normal + highlighted set per diagram instance); field name in the middle, multiplicities near the ends.                                                                                                                             |
| `EditDialogs.tsx`            | J07 dialogs: add a type; add a field / method / relationship to a box (tabs); edit a member (rename, visibility, static, final, delete). They build `DiagramEdit`s and show the app's refusal reason.                                                                                 |
| `edit-forms.ts`              | Pure helpers: `parseParams` (`Vehicle v, int n` or `v: Vehicle`), `memberRefOf`, `suggestRelation`, `RELATION_CHOICES`, `EditOutcome`.                                                                                                                                                |
| `overlay.ts`                 | J14: `DiagramOverlay` (pattern roles → coloured ring + role chip per box, legend; boxes without a role dimmed) and `DiagramBadges` (finding count per box, worst severity). `overlayFrom`, `badgesFrom` build them from plain role/finding lists, so the diagram never imports rules. |
| `frames.ts`                  | Package frames from the current node positions (follow boxes while dragging).                                                                                                                                                                                                         |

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
- Multiplicity is shown exactly as the model gives it (collections `0..*`; a composed collection filled in the constructor `1..*`).

## Editing (J07)

Pass `onEdit(edit) → { ok } | { ok: false, reason }` to make the diagram editable (without it,
it is read-only, as in J06). Optional `onUndo`/`onRedo`/`canUndo`/`canRedo` add toolbar buttons.

- **+ Type** (toolbar): kind, name, package (defaults to the filtered or most common package).
- **+** on a box: add a field, a method (its own name = constructor) or a relationship.
- **✎** on a member row (on hover/focus): rename, visibility, static, final, delete. A rename
  and a modifier change are two edits (two undo steps), rename first.
- **Drag** from the dot on a box's right edge to another box: while dragging, every box becomes
  a drop target; dropping opens the relationship form with the target filled in and a suggested
  kind (interface → realization, abstract class → inheritance, else association).

The diagram never writes code: `DiagramPane` sends each edit to the store's `editFromDiagram`,
which runs `model.editCode` and stores the result as one undoable command. The new code is
re-parsed and comes back as `model`, so the diagram always shows the code.
