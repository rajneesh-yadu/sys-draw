# views / console

stdout up to the current step; stderr and the outcome (with the error, if any) once the last step
is shown. Traces don't record stderr per step, so it appears only at the end.

- **Depends on:** views, trace.
- **Public API:** `index.ts` only (`ConsoleView`).
- **Status:** Built in J08.
