# views / memory

Memory view: stack frames with locals; heap objects with reference arrows; String pool and static bands; collectable objects greyed.

- **Depends on:** views (format), trace.
- **Public API:** `index.ts` only (`MemoryView`, `memoryModel`).
- **Status:** Built in J08.
- `memoryModel(exec)` is the pure part: threads → frames → cells (`this` first, then locals);
  heap objects sorted by id into bands `statics` (class-static), `pool` (interned strings), `heap`
  (everything else, incl. non-interned strings); one `Arrow { from: cellKey, to: heapId }` per ref.
  Cell keys: `t<thread>/f<frame>/<name>`, `<heapId>.<field>`, `<heapId>[<i>]`.
- `MemoryView` draws arrows in an SVG overlay, measured from the DOM after layout (and on resize).
  Every arrow path carries `data-from` / `data-to` / `data-highlighted`, so tests check arrows
  without layout. Hovering a value highlights its arrow and target; hovering an object highlights
  every arrow into it.
- Collection internals (renderHint) are drawn as raw fields until J12.
