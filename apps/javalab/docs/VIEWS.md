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
