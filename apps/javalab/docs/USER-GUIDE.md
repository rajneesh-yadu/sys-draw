# JavaLab — User guide

How to use each section of the JavaLab screen. Open the app with `pnpm dev` and go to `/javalab`
(standalone: `pnpm --filter @repo/javalab dev`). Everything is saved in your browser; only
**Run / Trace / Test** need the local runner (see [The runner](#9-the-runner)).

```
┌ Header: mode switcher · Progress · Runner dot · Shortcuts ───────────────────────┐
│ Projects │ Palette │ Board tabs                         │ Inspector / Problem /  │
│          │ Lessons │ ┌ Coding (editor) ┬ Workflow ────┐ │ Practice panel         │
│          │ Patterns│ │ files, tabs,    │ class / object│ │                        │
│          │ LLD     │ │ run bar         │ diagram       │ │                        │
│          │ Sandbox │ └─────────────────┴───────────────┘ │                        │
│          │         │ Bottom drawer: Memory Sequence Collections Threads Console   │
│          │         │                Tests Findings                                │
└──────────┴─────────┴──────────────────────────────────────┴────────────────────────┘
```

The one idea behind it: **your Java code is the truth.** The class diagram is a view of the code,
and every execution view (Memory, Sequence, Threads, Console…) is replayed from one recorded
*trace*. Edit the diagram and the code changes; step through a trace and every view follows.

## Contents

1. [Projects and boards](#1-projects-and-boards)
2. [Palette](#2-palette)
3. [Coding pane (editor)](#3-coding-pane-editor)
4. [Workflow pane (class diagram)](#4-workflow-pane-class-diagram)
5. [Run bar and trace player](#5-run-bar-and-trace-player)
6. [Bottom drawer](#6-bottom-drawer)
7. [Right panel: Inspector, Problem, Practice](#7-right-panel)
8. [Modes](#8-modes)
9. [The runner](#9-the-runner)
10. [Layout controls and shortcuts](#10-layout-controls-and-shortcuts)
11. [Progress page](#11-progress-page)
12. [Recipes](#12-recipes)

---

## 1. Projects and boards

- **Projects panel (far left).** A project groups boards. Use **New project** to create one and
  click its name to rename.
- **Board tabs (top of the centre).** A *board* is one tab: a set of Java files plus its diagram
  layout, last trace, test results and layout settings. **+** (New code board) adds one; click a
  name to rename it; the delete button on a tab removes it. Opening a lesson, pattern, problem or
  debug item from the palette creates a board for it, so your own Sandbox boards stay untouched.
- Everything autosaves (debounced) to the browser's IndexedDB. Reloading `/javalab/board/<id>`
  reopens the same board.

## 2. Palette

The tabs at the top pick what the list shows. Use **Search** (`/` focuses it) and the filter
drop-down to narrow.

| Tab | What you get | What happens on click |
| --- | --- | --- |
| **Lessons** | Core Java (11) and Collections (11) lessons: stack vs heap, String pool, pass-by-value, exceptions/`finally`, HashMap internals, LRU, iterators, generics and more | Opens a board in **Learn** mode with the lesson's code, recorded trace and narration |
| **Patterns** | Creational and structural GoF patterns (Singleton, Factory Method, Abstract Factory, Builder, Prototype, Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy) plus Strategy | Opens the pattern's example in Learn; its Refactor exercise is under the **Refactor** mode |
| **LLD** | Low-level design problems: parking lot, vending machine, logger framework, LRU cache, library management | Opens a **start dialog** (mode, clarifying questions), then a Guided board |
| **Sandbox** | Blank boards | Free play: write any Java |

Remaining GoF patterns, OOP/concurrency/JVM/modern lessons and more LLD problems are content
sessions still to come (see `PROGRESS.md`).

## 3. Coding pane (editor)

A multi-file Monaco editor (Java highlighting, red/yellow squiggles from the parser and compiler).

- **File tree.** Add, rename and delete files; folders are Java packages. Renaming a file also
  renames the class and `package` line inside it; *other* files that referenced it are left broken
  on purpose, so you see the errors until you fix every reference.
- **Tabs.** Open several files; **×** (or Delete) closes one.
- **Breakpoints.** Click the gutter next to a line number. They are used when you replay a trace
  (F9 jumps to the next one).
- **Format.** Cmd/Ctrl+S formats the file.
- **Undo / Redo.** The toolbar buttons undo *board* changes (typing, file add/rename/delete, format,
  and diagram edits) and are independent of Monaco's own Ctrl+Z inside the text.
- **Current-step highlight.** While a trace is open, the line the player is on is highlighted.
- **Click sync.** Click code and the matching class-diagram box lights up; click a box and the
  code is selected.

## 4. Workflow pane (class diagram)

A live UML class diagram built from the parsed code. It updates as you type (within ~300 ms).

**Reading it**

- Boxes show «stereotype», name, fields and methods with `+` `-` `#` `~` visibility; static members
  are underlined, abstract ones italic. Packages are drawn as frames.
- Six relationship lines: inheritance, realization, composition, aggregation, association,
  dependency, with multiplicity (`1`, `0..1`, `0..*`, `1..*`). Example: a `List<Spot> spots`
  created with `new` in the constructor draws a composition with `1..*`.
- Drag boxes to arrange them (positions are saved). New types are auto-laid-out.
- Collapse a box's members; use the filters to hide dependencies or show one package.
- **Patterns** selector (or **Show on diagram** in the Findings tab) colours classes by the pattern
  role they play; unmatched types are dimmed.
- A badge on a box shows how many review findings it has.

**Editing it (diagram → code).** Every edit rewrites only the lines it needs and is one undoable
step:

- **+ Type** adds a class, interface, enum, record or abstract class in the right package/file.
- **+** on a box adds a field or method; **✎** on a member renames, changes visibility/static/final
  or deletes it.
- **Draw a line** by dragging from a box's handle to another box. Realization/inheritance adds
  `implements`/`extends` plus `@Override` stubs; composition/aggregation/association adds a field
  of the right type (a `List<…>` when the multiplicity is many).
- If an edit would be invalid Java (or the file has a syntax error) it is refused and nothing
  changes.

While a trace plays, the same pane can show the **object diagram**: live objects as UML object
boxes (`spot1 : Spot`) with links.

## 5. Run bar and trace player

The run bar sits above the editor.

| Button | Does | Output goes to |
| --- | --- | --- |
| **Run** (Cmd/Ctrl+Enter) | Compiles and runs `main`, shows stdout/stderr | Console tab |
| **Trace** (+Shift) | Runs while recording every step | Memory tab + player |
| **Test** (+Alt) | Runs the board's JUnit tests | Tests tab |
| **Cancel** | Stops a running job | — |
| **Main class** | Picks which class's `main` to run | — |

Compile errors appear as editor markers. If the runner is not running you get a plain "start the
runner" message with the command; nothing else breaks.

**The player.** After a trace (yours, or a lesson's recorded one) the player bar appears:

- Step **over / into / out / back**, **play/pause**, a **timeline scrubber** to jump anywhere, and
  a speed control.
- **Continue** to the next breakpoint, or **back** to the previous one.
- Stepping back rebuilds the exact earlier state, so views always match the step.

## 6. Bottom drawer

Seven tabs (open/close the drawer with Cmd/Ctrl+J; Alt+1…7 select a tab). All read the current
trace step. Drag a tab to reorder them.

| Tab | Use it to |
| --- | --- |
| **Memory** | See the stack (frames and locals per thread) on the left and heap objects with reference arrows on the right, plus String-pool and static-field bands. Orphaned objects are greyed ("collectable" is a teaching view of reachability, not real GC timing). Hover a value to highlight its arrow. Collections are drawn by their renderer; tick **Raw fields** (or a collection's own **raw fields** button) for the underlying fields. Objects used as locks show a 🔒 badge |
| **Sequence** | Whole-run sequence diagram: lifelines per object, call/return arrows, `«create»`, red exception arrows. The current step's message is highlighted; **click an arrow to jump the player there**. **Collapse JDK calls** hides library frames |
| **Collections** | Larger drawings of every live collection: HashMap/HashSet/ConcurrentHashMap buckets, chains and tree bins (and the resize/treeify notes), ArrayList capacity vs size, LinkedList nodes, TreeMap/TreeSet red-black tree, PriorityQueue heap, ArrayDeque ring |
| **Threads** | One lane per thread coloured by state, lock acquire ▼ / wait ◆ / release △ markers (click to seek), "who holds what" table and the wait-for graph. A deadlock is outlined in red with a "jump there" link. With no trace, five recorded examples are offered: deadlock, lock ordering, lost update, check-then-act, producer/consumer |
| **Console** | stdout/stderr up to the current step |
| **Tests** | Visible and hidden JUnit results with failure messages; **trace this test** replays a failing one so you can watch which object held the wrong state |
| **Findings** | Design-review results (see below) and detected patterns |

**Findings.** Twelve SOLID/OOP/Java rules run on every code change (switch-on-type, god-class,
refused-bequest, fat-interface, new-in-high-level, public-mutable-field, equals-without-hashcode,
mutable-static-state, unsafe-singleton, inheritance-for-reuse, anemic-domain, catch-all-exception).
Each finding shows the severity, principle and a `File.java:line` button that jumps to the code;
expand **Why it matters and how to fix it** for the explanation and suggested pattern. The right
column lists detected patterns with a confidence chip and evidence (it is a heuristic).

## 7. Right panel

What the right-hand panel shows depends on the board:

- **Inspector** (Sandbox, Learn): board settings, such as the **Java** version (17 or 21).
- **Problem column** (LLD boards in Guided/Interview): the nine-step guide.
  1. *Clarify* — answer the clarifying questions (defaults provided; your answers choose which
     hidden tests apply). Answer them before coding; this is scored.
  2. *Actors and use cases* — edit the lists.
  3. *Entities* — the noun-extraction helper highlights nouns in the requirements; add them as
     empty classes.
  4. *Relationships* — draw them in the Workflow pane.
  5. *Behaviour and APIs* — add signatures; Findings flag misplaced responsibilities.
  6. *Patterns* — apply Strategy, Factory, Observer where they earn their place.
  7. *Implement and run* — fill in the starter, press **Test**, trace failing tests.
  8. *Concurrency* — a hidden multi-threaded test exposes races; use the Threads tab.
  9. *Extend* — follow-ups ("add EV charging") arrive one at a time; the rubric rewards adding
     classes over editing existing ones.

  Each step shows a done/not-done tick. At the end, **Compare** shows your design beside the
  reference solutions with trade-off notes. The score follows the rubric (hidden tests, concurrency,
  follow-up changes, no error findings, extensible pricing, clarifying questions).
- **Practice panel** (Learn, Predict, Debug, Refactor): the mode's own controls — narration and
  quiz, question and options, bug symptom and hint, or exercise goals (see Modes).

## 8. Modes

Switch from the header **mode switcher**. A mode that fits the current board switches in place;
otherwise a picker lists what it can start.

| Mode | How to use it | Done when |
| --- | --- | --- |
| **Learn** | Open a lesson or pattern from the palette. The trace opens by itself; narration follows the current step. A predict-output quiz appears first ("before you play"); other quizzes open at the end | The lesson quiz is passed |
| **Sandbox** | Write any Java, watch the diagram, then Run / Trace | Free play |
| **Guided LLD** | Pick an LLD problem and work the nine steps with hints | Each step's check passes |
| **Interview** | Same problems, 45-minute clock, no hints or reference, follow-ups at minutes 20, 28 and 36; auto-finishes at time-up | Your rubric score. Switching a Guided board to Interview starts the clock on the same board |
| **Debug** | Ten items, one per bug kind (NPE, `equals`/`hashCode`, ConcurrentModificationException, deadlock, memory leak, wrong pattern, race, String identity, Integer cache, mutable hash key). Read the symptom, use the hint, fix the code | The failing test passes |
| **Predict** | Choose the output (keys 1–9), then watch the trace. Streaks are tracked. 150 stand-alone bank questions plus the lesson quizzes. **Random practice set**: pick a topic (or All) and 5/10/20 questions; **N** goes to the next question; the summary links to the lessons for questions you missed | Correct answer |
| **Refactor** | Turn given code into a pattern (e.g. replace a `switch` with Strategy) with the visible tests staying green | Tests pass and the design checks (no target-rule findings, pattern detected) are green |

## 9. The runner

The runner is a small local Java 21 service on `127.0.0.1:7071`. It is only needed to run **your
own** code; lessons, recorded traces, diagrams, findings and quizzes work without it.

1. Install JDK 21 and Maven (`brew install openjdk@21 maven`; check `java -version`, `mvn -v`).
2. From the repo root: `pnpm runner` (same as `./runner/start.sh`).
3. The header **Runner dot** turns green when `/health` answers; grey means offline.

Limits per run: 10 s, 50,000 steps, 1 MB output, 256 MB heap. Each run is a separate JVM in a temp
folder that is deleted afterwards. It does not fully sandbox malicious code, so only run your own.

To re-record a lesson/pattern/quiz folder's trace (content authors): `pnpm javalab:record <folder>`.

## 10. Layout controls and shortcuts

Layout is saved **per board**.

- **Side panels.** The thin strip with a chevron on the inner edge of the left and right panels
  collapses it toward its own screen edge; the freed width goes to the centre. Click the strip,
  now at the edge, to reopen. Collapsed panels keep their state.
- **Coding | Workflow split.** Drag the divider, use ←/→ on it (5% steps), or double-click / Home to
  go back to 50%. Limited to 20–80%.
- **Drawer tabs.** Drag a tab to reorder; the order is saved.

Press `?` or the header **Shortcuts** button for the live list. On Windows/Linux read ⌘ as Ctrl.

| Group | Keys |
| --- | --- |
| Run | ⌘+Enter run · ⌘+Shift+Enter trace · ⌘+Alt+Enter test |
| Trace player | F8 step over · F7 step into · Shift+F8 step out · Shift+F7 step back · F9 / Shift+F9 next / previous breakpoint · Alt+P play/pause |
| Drawer | ⌘+J show/hide · Alt+1…7 Memory, Sequence, Collections, Threads, Console, Tests, Findings |
| Panels and split | ⌘+\\ both side panels · ⌘+Alt+←/→ left/right panel · ⌘+Alt+↑/↓ more room for Coding/Workflow · ⌘+Alt+0 reset split · ⌘+Shift+←/→ move the focused drawer tab |
| Palette | `/` search |
| Predict | 1–9 choose answer · N next question / new set |

Run and player keys work inside the editor; the layout and Predict keys are ignored while you type
in a text field or dialog. Some browsers reserve combos (Chrome on macOS uses ⌘+⌥+←/→ for tab
switching), so use the chevrons if a key never arrives.

## 11. Progress page

Header **Progress**: attempts, scores, time and streaks per lesson, pattern, quiz, debug item and
LLD problem; weak topics with suggested next steps; SysDraw attempts are shown read-only. It is
stored in this browser (`localStorage` key `javalab.progress`).

## 12. Recipes

**See how a HashMap resizes.** Palette → Lessons → *HashMap internals*. Press play, open the
Collections or Memory tab, and watch the amber slots and the "16 → 32" note.

**Draw a design, get the code.** Sandbox → Workflow pane → **+ Type** `FeeStrategy` (interface) and
`HourlyFee`, then drag a line from `HourlyFee` to `FeeStrategy` and choose realization. Check the
editor: `implements FeeStrategy` and an `@Override` stub were added.

**Debug a failing test.** Run **Test**, open the Tests tab, click **trace this test**, then step
back through Memory to find the object holding the wrong state.

**Find a deadlock.** Threads tab with no trace → load *deadlock*. The red cycle shows who waits on
whom; click "jump there" to see the step.

**Practice for an interview.** Palette → LLD → *Parking lot* → Interview. Clarify first, design,
run the visible tests, then handle the follow-ups; compare with the reference afterwards.

**Quick Java quiz.** Mode → Predict → Random practice set → topic and size → answer with 1–9, N for
the next question.
