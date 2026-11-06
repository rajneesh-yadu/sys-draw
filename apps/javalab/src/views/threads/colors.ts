/** Lane colours per thread state (J13). */
import type { ThreadStateName } from './model';

export const STATE_COLORS: Record<ThreadStateName, string> = {
  NEW: '#cbd5e1',
  RUNNABLE: '#22c55e',
  BLOCKED: '#f97316',
  WAITING: '#eab308',
  TIMED_WAITING: '#93c5fd',
  TERMINATED: '#e2e8f0',
};
