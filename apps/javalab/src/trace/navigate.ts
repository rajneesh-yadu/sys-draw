/**
 * Where each stepping command lands. Pure functions over a PreparedTrace; every one returns a
 * step index (the last step when nothing further matches, step 0 when going back past the start).
 */
import type { Breakpoint } from './types';
import type { PreparedTrace } from './state';

const last = (p: PreparedTrace) => p.trace.steps.length - 1;

/** Next step of the same thread whose stack is no deeper (calls are run, not entered). */
export function stepOverTarget(p: PreparedTrace, i: number): number {
  const steps = p.trace.steps;
  const tid = steps[i]?.threadId;
  const d = p.depth[i]!;
  for (let j = i + 1; j < steps.length; j++) {
    if (steps[j]!.threadId === tid && p.depth[j]! <= d) return j;
  }
  return last(p);
}

/** First step of the same thread after the current method returned (shallower stack). */
export function stepOutTarget(p: PreparedTrace, i: number): number {
  const steps = p.trace.steps;
  const tid = steps[i]?.threadId;
  const d = p.depth[i]!;
  for (let j = i + 1; j < steps.length; j++) {
    if (steps[j]!.threadId === tid && p.depth[j]! < d) return j;
  }
  return last(p);
}

const NO_STOP = new Set(['return', 'thread-end']);

/**
 * A breakpoint stops a step when the step is on a breakpoint line and has just arrived there
 * (the previous step was elsewhere). Return and thread-end steps never stop.
 */
export function isBreakpointHit(
  p: PreparedTrace,
  j: number,
  breakpoints: ReadonlySet<string>,
): boolean {
  const s = p.trace.steps[j];
  if (!s || NO_STOP.has(s.event) || !breakpoints.has(`${s.file}:${s.line}`)) return false;
  const prev = p.trace.steps[j - 1];
  return !prev || prev.threadId !== s.threadId || prev.file !== s.file || prev.line !== s.line;
}

export function breakpointKeys(breakpoints: readonly Breakpoint[]): Set<string> {
  return new Set(breakpoints.map((b) => `${b.file}:${b.line}`));
}

/** Run forward to the next breakpoint (or the end). */
export function continueTarget(
  p: PreparedTrace,
  i: number,
  breakpoints: ReadonlySet<string>,
): number {
  for (let j = i + 1; j < p.trace.steps.length; j++) {
    if (isBreakpointHit(p, j, breakpoints)) return j;
  }
  return last(p);
}

/** Run backwards to the previous breakpoint (or step 0). */
export function reverseContinueTarget(
  p: PreparedTrace,
  i: number,
  breakpoints: ReadonlySet<string>,
): number {
  for (let j = i - 1; j > 0; j--) {
    if (isBreakpointHit(p, j, breakpoints)) return j;
  }
  return 0;
}

/** Next `call` step into a method with this name (any class); -1 when there is none. */
export function nextCallTarget(p: PreparedTrace, i: number, method: string): number {
  const steps = p.trace.steps;
  for (let j = i + 1; j < steps.length; j++) {
    if (steps[j]!.event === 'call' && p.topMethod[j] === method) return j;
  }
  return -1;
}
