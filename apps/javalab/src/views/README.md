# views

Execution views that subscribe to the current trace step. One subfolder per view.

- **Depends on:** core, trace, registry.
- **Public API:** `index.ts` only.
- **Status:** J08 built `PlayerBar` (controls, scrubber, speed, narration, stale-code warning),
  `usePlayer(player)`, `memory/`, `console/` and `objects/` (object diagram). J10 added `tests/`
  (JUnit results). J11 added `sequence/` (sequence diagram). Collections (J12), threads (J13)
  and bytecode are still empty.
- Shared helpers in `format.ts`: `shortClass`, `primitiveText`, `objectPreview`.
