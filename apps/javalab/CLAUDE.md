JavaLab teaches Java (21), OOP, design patterns and low-level design (LLD) visually.
The user writes or loads Java code; JavaLab shows a UML class diagram synced with the code,
steps through execution showing stack, heap, threads and collections, reviews the design
(SOLID, patterns) and runs JUnit tests for LLD problems like "design a parking lot".

Non-negotiables (details in apps/javalab/docs/ARCHITECTURE.md):
- Source code is the single source of truth; the class diagram is a view of the parsed
  CodeModel. Diagram edits become code edits.
- All execution visuals read one Trace format. Traces come from the local runner
  (runner/) or from recorded trace.json files shipped with lessons. The UI never cares which.
- Lessons, patterns, LLD problems, rules, quizzes and visual renderers are registry entries.
- If the runner is offline, everything except "run my own code" still works.
