# JavaLab — Views

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Views and visualizers

The screen keeps SysDraw's layout (projects | palette | centre | inspector | bottom drawer), but the centre becomes a split of code and pictures that stay in sync.

| View             | Shows                                                                                                                                                                                             | Synced with                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Code editor      | Multi-file Java with tabs, errors, current-step highlight, breakpoints                                                                                                                            | CodeModel, Trace step                  |
| Class diagram    | UML boxes (name, fields, methods with + - # \~ visibility), stereotypes («interface», «abstract», «enum», «record»), six relationship arrows with multiplicity; package grouping; collapse/expand | CodeModel (live), layout (saved)       |
| Object diagram   | Live objects at the current step as UML object boxes (`spot1 : Spot`) with links                                                                                                                  | Trace step                             |
| Memory view      | Left: stack frames per thread with locals. Right: heap objects with arrows. Separate bands for String pool and static fields; collectable objects greyed                                          | Trace step                             |
| Sequence diagram | Lifelines per object, call and return arrows, self-calls, exceptions; generated from call/return events                                                                                           | Trace (whole run, current step marked) |
| Threads view     | One lane per thread over time, coloured by state; lock icons for held/waited monitors; deadlock cycle in red                                                                                      | Trace                                  |
| Collections view | Renderer per class: HashMap buckets and tree bins, ArrayList backing array with capacity, LinkedList nodes, TreeMap red-black tree, PriorityQueue heap, ArrayDeque ring                           | Trace step                             |
| Bytecode view    | `javap` output per method with the current line's instructions highlighted                                                                                                                        | Runner `/bytecode`                     |
| Tests panel      | Visible and hidden test results, failure message, "trace this test" button                                                                                                                        | Runner `/test`                         |
| Findings panel   | Rule findings with jump-to-code and suggested pattern                                                                                                                                             | CodeModel                              |
| Pattern overlay  | Colours classes by the pattern role they play (e.g. Context, Strategy, ConcreteStrategy)                                                                                                          | Pattern detection                      |
| Console          | stdout/stderr up to the current step                                                                                                                                                              | Trace step                             |

**Interaction rules**

- Clicking anything (a box, an object, an arrow, a lifeline) highlights its code; clicking code highlights its diagram element.
- Diagram edits (add class, field, method, relationship; rename; change visibility) are turned into code edits by a code generator, then re-parsed. Each is one undoable command.
- Layout is the only diagram data that is saved; everything else is re-derived from code.
- JVM concepts that can't be traced line by line (class loading, JIT, GC generations, memory areas) are taught as authored animations in lessons, clearly labelled as illustrations.

## Workspace layout controls (J22)

Saved **per board** in the board's optional `shell` field (`ShellLayoutSchema`, no schema bump; a
bad value falls back to its default). Not undoable; autosaved with the board. Code:
`app/shell/layout.ts` (rules + `useShellLayout`), `Dock.tsx`, `SplitPane.tsx`, `BottomDrawer.tsx`.

- **Side docks.** Left = projects + palette, right = inspector / LLD guide / practice panel. Same
  design as SysDraw: open, a panel header shows the title and a hide icon (PanelLeftClose /
  PanelRightClose); collapsed, the dock becomes a 40 px rail at its own screen edge with a show icon
  (PanelLeftOpen / PanelRightOpen), one icon per section (FolderTree = Projects, Shapes = Palette,
  each reopens the dock) and the title written vertically. The centre takes the freed width.
  Collapsed content stays mounted, so panel state is kept; focus moves to the counterpart button. Fields `leftOpen` / `rightOpen` (default open). Dock
  widths are fixed (no dock resizing in J22), so reopening restores the same width.
- **Coding | Workflow split.** `role="separator"` divider: drag with the mouse (live, saved on
  release), arrow keys (5% steps) or double-click / Home to restore 50%. Field `split` = Coding
  share, limited to 20–80% and to at least 240 px per pane when the width allows.
- **Drawer tabs.** All seven tabs reorder by dragging (5 px threshold; the click that ends a drag
  is swallowed so the tab is not activated; text selection is suppressed) or with the keyboard.
  Fields `drawerOrder` (completed with missing tabs when read) and `drawerTab` (the tab shown on
  this board; the device pref is the fallback). Open/closed state of the drawer stays per device; it is toggled by a PanelBottomClose /
  PanelBottomOpen icon button at the right of the tab strip (or Ctrl/⌘+J).
- **Drawer height (J22b).** Same as SysDraw's metrics drawer: the drawer's top edge is a
  `role="separator"` handle. Drag up to grow it (the Coding | Workflow panes shrink), down to
  shrink it; focused, ↑/↓ (24 px), Page Up/Down (120 px), Home (minimum), End (maximise) and Enter
  (toggle). Double-click or the Maximize2 / Minimize2 button maximises (the body takes all but
  `16rem` of the window). Until first resized the height is automatic per tab. Stored per device
  in the UI prefs (`drawerHeightPx`, `drawerMaximized`); helpers in `app/shell/drawer-size.ts`.
- **Shortcuts** (all ignored in text fields and dialogs, listed in the Shortcuts help): Ctrl/⌘+\
  both docks (closes both if either is open, else opens both), Ctrl/⌘+Alt+←/→ left / right dock,
  Ctrl/⌘+Alt+↑/↓ give Coding / Workflow 5% more, Ctrl/⌘+Alt+0 default split, Ctrl/⌘+Shift+←/→
  move the focused drawer tab (does nothing when no drawer tab has the focus). Alt+1…7 keep
  selecting tabs by name, not by position.

## Sequence view implementation notes (J11)

Code in `src/views/sequence` (README there). `buildSequence(trace)` turns the whole trace into
lifelines (one per object, one per class for static code, the first is the «client»), messages
(call, «create», return with value, `super(…)` self-calls, red exception markers and `throws`
arrows) and activation bars, in one pass over the steps. The drawer's Sequence tab shows it for
the board's trace: the message at the current step is highlighted and later ones are faded;
clicking an arrow (or Enter on it) seeks the player to that step, so the editor and memory view
follow. The details line under the diagram shows the step, file:line, named arguments and, for
exceptions, the stack. "Collapse JDK calls" hides frames of classes outside the trace's files
(on by default). Long traces draw a window of 300 messages around the current one.

## Collection renderers implementation notes (J12)

- **Registry:** `renderer.hashmap`, `renderer.hashset`, `renderer.arraylist`, `renderer.linkedlist`,
  `renderer.treemap` (TreeMap and TreeSet), `renderer.priorityqueue`, `renderer.arraydeque`,
  `renderer.concurrenthashmap`. Each entry's `component` names a model in
  `views/collections/render.ts` (`COLLECTION_MODELS`) and a component in
  `views/collections/components.ts` (`RENDERER_COMPONENTS`); a test checks both exist.
- **Render hints:** `renderHints()` (every `matches` of every entry) goes with every Trace, traced
  test and `pnpm javalab:record`, so the runner sends real internals (`table`, nodes,
  `elementData`, `root`, `head`/`tail`…). The runner's `renderHint` is the hinted class the object
  is, or extends: a LinkedHashMap is drawn by the HashMap renderer. A trace recorded without hints
  only has summaries; its collections show as raw fields.
- **Models (pure):** `renderCollection(heap, object)` → `{ model, slots, owned, inline }`. Slots are
  the keys/values/elements drawn, with step-stable keys (`<collection>#<node>.key`, `#[i]`), so the
  memory view draws arrows from them and `collectionChange(cur, prev)` diffs two steps: changed
  slots (amber, with a one-shot flash) and a note — first allocation, resize ("16 → 32 because size
  13 passed the threshold 12", entries that changed bucket marked "was [i]"), resize instead of
  treeify (table < 64), treeify, ArrayList/ArrayDeque/PriorityQueue growth, TreeMap new root.
- **Memory view:** a collection with a renderer is drawn in the heap band in place of its raw
  fields. Objects the drawing replaces (`owned`: everything reachable from the collection without
  passing a drawn value) are hidden, and so are values written in place (strings, boxed values,
  enum constants, value objects with ≤ 3 primitive/string fields such as `Key(3)`) unless a
  visible frame or object also points at them. Collectable JDK internals (old nodes after treeify)
  are hidden while renderers are on, with a count in the footnote. **Raw fields** (heap band
  checkbox) turns every renderer off; each drawn collection also has a **raw fields** button
  (and a **drawn** button back).
- **Collections tab** (drawer, after Sequence): every live collection at the current step, larger,
  references written as `Class @id` (no arrows).
- **HashMap / HashSet / ConcurrentHashMap:** bucket strip (blue chain, green tree bin, violet
  forwarding node; number = entries), then one row per non-empty bucket: chain of `key = value`
  nodes, or the tree bin as a red-black tree. Long chain under 64 buckets gets the "doubles the
  table instead" note. ConcurrentHashMap shows `sizeCtl` and `baseCount + counter cells`.
- **ArrayList:** backing array with used vs free slots (`size` / `capacity`, 0 = the shared empty
  array). **LinkedList:** nodes first → last. **ArrayDeque:** ring of slots with head/tail (a row
  above 48 slots). **TreeMap/TreeSet:** red-black tree by in-order rank. **PriorityQueue:** heap as
  a tree and as the array.
- **Fixtures:** `views/collections/fixtures/<name>/files/demo/*.java` + `trace.json`, recorded with
  `node scripts/record-collection-fixtures.mjs [name…]` (runner on).

## Threads view implementation notes (J13)

- **Layout:** deadlock banner (or "a deadlock forms at step N — jump there"), state legend, one
  SVG lane per thread (8 px per step, 480–2,400 px wide, scrolls), then the threads table, "who
  holds what" (monitor, held by, blocked on it, waiting in wait/join) and the wait-for graph.
- **Lane encoding:** bar colour = thread state (RUNNABLE green, BLOCKED orange, WAITING amber,
  TIMED_WAITING light blue, TERMINATED a thin line); a dark tick under the bar = this thread ran
  that step (shows interleaving in the race lessons); ▼ acquire, ◆ wait, △ release markers above
  (click → seek); a red box around the steps where the thread is in a deadlock cycle.
- **Wait-for graph:** BLOCKED → owner of the monitor (solid, labelled with the lock); `join()` →
  the joined thread (dashed). `Object.wait()` adds no edge. Cycle members are red and drawn side by
  side; other threads in a row below, "stuck behind the deadlock" when their chain reaches a cycle.
- **Memory view:** each thread column now says what it holds and what it is blocked / waiting on
  (red when deadlocked); objects used as monitors get a 🔒 badge (locked by, blocked, waiting).
  Collections drawn by a renderer don't show the badge (rarely used as locks; Raw fields shows it).
- **Examples:** the Threads tab offers five recorded concurrency examples when the board has no
  trace (deadlock, lock ordering, lost update, check-then-act, producer/consumer). They load as
  lazy chunks and open as a new board with the trace, so they work without the runner.
- **Lock names:** static field (`Deadlock.accountA`), `thread "name"` (join), `Cls.class` (static
  synchronized), else `Cls @id`.
