/**
 * TracePlayer: one trace, a current step, stepping commands and timed playback. A tiny external
 * store (subscribe / getSnapshot), so React reads it with useSyncExternalStore and tests drive it
 * without React. Every view subscribes to the same player.
 */
import type { Trace } from '@/core';
import {
  breakpointKeys,
  continueTarget,
  isBreakpointHit,
  nextCallTarget,
  reverseContinueTarget,
  stepOutTarget,
  stepOverTarget,
} from './navigate';
import { prepareTrace, stateAt, type ExecState, type PreparedTrace } from './state';
import type { Breakpoint } from './types';

/** Playback speeds, in steps per second. */
export const PLAYER_SPEEDS = [1, 2, 5, 10, 25] as const;
export type PlayerSpeed = (typeof PLAYER_SPEEDS)[number];
export const DEFAULT_SPEED: PlayerSpeed = 5;

export interface PlayerSnapshot {
  index: number;
  count: number;
  exec: ExecState;
  playing: boolean;
  speed: PlayerSpeed;
  /** Why playback stopped last time, if it stopped by itself. */
  stoppedAt?: 'breakpoint' | 'end' | undefined;
}

export interface PlayerTimer {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}
const realTimer: PlayerTimer = {
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (h) => globalThis.clearInterval(h as ReturnType<typeof setInterval>),
};

export class TracePlayer {
  readonly trace: Trace;
  readonly prepared: PreparedTrace;
  private snap: PlayerSnapshot;
  private listeners = new Set<() => void>();
  private bps = new Set<string>();
  private handle: unknown = null;
  private readonly timer: PlayerTimer;

  constructor(trace: Trace, options: { timer?: PlayerTimer; at?: number } = {}) {
    if (trace.steps.length === 0) throw new Error('This trace has no steps to play');
    this.trace = trace;
    this.prepared = prepareTrace(trace);
    this.timer = options.timer ?? realTimer;
    const exec = stateAt(this.prepared, options.at ?? 0);
    this.snap = {
      index: exec.index,
      count: trace.steps.length,
      exec,
      playing: false,
      speed: DEFAULT_SPEED,
    };
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = (): PlayerSnapshot => this.snap;

  private set(patch: Partial<PlayerSnapshot>): void {
    this.snap = { ...this.snap, ...patch };
    for (const fn of this.listeners) fn();
  }

  /** Jump to any step (clamped). Clears the "stopped at" reason. */
  seek(index: number): void {
    const exec = stateAt(this.prepared, index, this.snap.exec);
    if (exec === this.snap.exec && this.snap.stoppedAt === undefined) return;
    this.set({ index: exec.index, exec, stoppedAt: undefined });
  }

  get atEnd(): boolean {
    return this.snap.index >= this.snap.count - 1;
  }

  stepInto(): void {
    this.seek(this.snap.index + 1);
  }
  stepBack(): void {
    this.seek(this.snap.index - 1);
  }
  stepOver(): void {
    this.seek(stepOverTarget(this.prepared, this.snap.index));
  }
  stepOut(): void {
    this.seek(stepOutTarget(this.prepared, this.snap.index));
  }
  /** Run to the next breakpoint, or the end. */
  continue(): void {
    const j = continueTarget(this.prepared, this.snap.index, this.bps);
    this.seek(j);
    if (isBreakpointHit(this.prepared, j, this.bps)) this.set({ stoppedAt: 'breakpoint' });
  }
  /** Run backwards to the previous breakpoint, or step 0. */
  reverseContinue(): void {
    this.seek(reverseContinueTarget(this.prepared, this.snap.index, this.bps));
  }
  /** Run to the next call of `method`; false (and no move) when it is never called again. */
  runToCall(method: string): boolean {
    const j = nextCallTarget(this.prepared, this.snap.index, method);
    if (j < 0) return false;
    this.seek(j);
    return true;
  }

  setBreakpoints(breakpoints: readonly Breakpoint[]): void {
    this.bps = breakpointKeys(breakpoints);
  }

  setSpeed(speed: PlayerSpeed): void {
    if (speed === this.snap.speed) return;
    const playing = this.snap.playing;
    if (playing) this.stopTimer();
    this.set({ speed });
    if (playing) this.startTimer();
  }

  /** Step forward at the current speed; stops at a breakpoint or at the end. */
  play(): void {
    if (this.snap.playing) return;
    if (this.atEnd) this.seek(0);
    this.set({ playing: true, stoppedAt: undefined });
    this.startTimer();
  }
  pause(): void {
    if (!this.snap.playing) return;
    this.stopTimer();
    this.set({ playing: false });
  }
  toggle(): void {
    if (this.snap.playing) this.pause();
    else this.play();
  }

  private startTimer(): void {
    this.handle = this.timer.setInterval(() => this.tick(), 1000 / this.snap.speed);
  }
  private stopTimer(): void {
    if (this.handle !== null) this.timer.clearInterval(this.handle);
    this.handle = null;
  }
  private tick(): void {
    const next = this.snap.index + 1;
    if (next >= this.snap.count) {
      this.stopTimer();
      this.set({ playing: false, stoppedAt: 'end' });
      return;
    }
    this.seek(next);
    if (isBreakpointHit(this.prepared, next, this.bps)) {
      this.stopTimer();
      this.set({ playing: false, stoppedAt: 'breakpoint' });
    } else if (next === this.snap.count - 1) {
      this.stopTimer();
      this.set({ playing: false, stoppedAt: 'end' });
    }
  }

  dispose(): void {
    this.stopTimer();
    this.listeners.clear();
  }
}
