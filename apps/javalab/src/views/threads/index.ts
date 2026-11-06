/** views / threads — public API. Thread lanes, lock ownership, deadlock cycle highlight. See README.md. */
export { ThreadsView, type ThreadsViewProps } from './ThreadsView';
export { STATE_COLORS } from './colors';
export {
  deadlockAt,
  describeDeadlock,
  laneStateAt,
  lockLabel,
  threadsAt,
  threadsTimeline,
  waitForGraph,
  type DeadlockSpan,
  type LockEventKind,
  type LockMarker,
  type LockRow,
  type StateRun,
  type StepRun,
  type ThreadLane,
  type ThreadRow,
  type ThreadsAt,
  type ThreadsTimeline,
  type ThreadStateName,
  type WaitEdge,
  type WaitForGraph,
} from './model';
export {
  loadThreadExample,
  THREAD_EXAMPLES,
  type ThreadExample,
  type ThreadExampleId,
} from './fixtures';
