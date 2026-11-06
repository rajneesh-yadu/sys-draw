# views / sequence

Sequence diagram generated from a trace's call / return / exception events (J11).

- **Depends on:** core, views (format helpers). Pure model in `model.ts`, React view in
  `SequenceView.tsx`.
- **Public API:** `index.ts` only.
- **Status:** Built in J11. Shown in the drawer's Sequence tab for the active board's trace.

| Export                                    | Does                                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `buildSequence(trace, { collapseJdk? })`  | One pass over the steps → `SequenceModel { lifelines, messages, activations, threads }` |
| `messageAt(model, step)`                  | Row of the last message at or before a step (the current-step marker), binary search    |
| `stackLines(message)`                     | An exception's stack as `at Cls.method (File.java:12)` lines                            |
| `SequenceView({ trace, index, onSeek? })` | SVG diagram; click / Enter on an arrow calls `onSeek(step)`                             |
| `SEQUENCE_WINDOW`                         | Rows drawn at once (300); longer traces show a window around the current message        |

**Rules** (details in the header of `model.ts`):

- Lifelines: one per object (`thisRef`, labelled with the runtime class, so `Vehicle.plate()` on a
  `Car` stays on the Car), one per class for static code, in order of first sight. The first is
  the «client» (main, or the traced test).
- `call` → call arrow with argument values; `<init>` on a new object → «create»; `<init>` on the
  same object → `super(…)` self-call; lambdas → `λ in <method>`. `return` → dashed arrow with the
  value (none for constructors).
- `exception` → red ✕ on the throwing lifeline with its stack. Frames that leave before any line
  runs (a `return`, or a stack that is just shorter on the next step — the runner sends no return
  for frames an exception unwinds) become red `throws X` arrows; a `line` step means it was caught.
- Other threads start with a found message; with several threads, arrows are coloured per thread.
- **Collapse JDK calls** (default on, toggle shown only when the trace has JDK frames): frames of
  classes outside the trace's files get no lifeline; their callbacks into user code come from the
  nearest visible caller. The runner already filters to user classes, so runner traces rarely
  have any.

**Fixture:** `fixtures/parking-lot/` — a small parking-lot reference solution (`files/parking`,
`parking.Client` parks a car, then a truck that doesn't fit) and its `trace.json`, recorded by the
J09 runner. J15 will add the full reference solutions to `registry/lld/parking-lot`; this fixture
can move there then. To re-record it with the runner on (`pnpm runner`), from
`fixtures/parking-lot`:

```sh
node -e "const fs=require('fs');const files=fs.readdirSync('files/parking').map(f=>({path:'parking/'+f,content:fs.readFileSync('files/parking/'+f,'utf8')}));fetch('http://127.0.0.1:7071/trace',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({files,mainClass:'parking.Client'})}).then(r=>r.text()).then(t=>fs.writeFileSync('trace.json',t))" && npx prettier --write trace.json
```

Then check the step numbers asserted in `sequence.test.tsx` (heap ids `@2`, `@4`, `@7`, `@8`, `@9`).
