# views / objects

UML object diagram of the current trace step: the program's own objects as `a, b : Counter` boxes
with attribute values, links labelled by field name, collectable objects greyed.

- **Depends on:** views (format helpers), trace.
- **Public API:** `index.ts` only.
- **Status:** Built in J08. Custom SVG on a fixed grid (not React Flow: the `diagram` module may not
  import `trace`), so a step always draws the same picture. JDK objects (strings, arrays, boxed
  values, collections) are shown as attribute values, not boxes.
