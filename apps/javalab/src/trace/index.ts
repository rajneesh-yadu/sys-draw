/** trace — public API. Trace player: state rebuild from snapshot + diffs, stepping, breakpoints. Pure TS. See README.md. */
export {
  collectableOf,
  compareHeapIds,
  prepareTrace,
  snapshotBefore,
  stateAt,
  type ExecState,
  type PreparedTrace,
} from './state';
export {
  breakpointKeys,
  continueTarget,
  isBreakpointHit,
  nextCallTarget,
  reverseContinueTarget,
  stepOutTarget,
  stepOverTarget,
} from './navigate';
export {
  DEFAULT_SPEED,
  PLAYER_SPEEDS,
  TracePlayer,
  type PlayerSnapshot,
  type PlayerSpeed,
  type PlayerTimer,
} from './player';
export type { Breakpoint } from './types';
