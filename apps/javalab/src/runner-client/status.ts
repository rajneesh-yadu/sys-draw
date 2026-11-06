/**
 * Runner status: polls `/health` so the UI can show a green / grey dot. Polls quickly while
 * offline (so starting the runner is noticed within seconds) and slowly while online. Pure TS:
 * timers are injectable for tests.
 */
import { isRunnerError, type RunnerClient } from './client';
import type { RunnerHealth } from './protocol';

export type RunnerState = 'checking' | 'online' | 'offline';

export interface RunnerStatus {
  state: RunnerState;
  /** Set while online. */
  health?: RunnerHealth;
  /** Why the last check failed (offline). */
  error?: string;
  checkedAt?: number;
}

export interface MonitorTimer {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  now(): number;
}

const realTimer: MonitorTimer = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
};

export interface RunnerMonitorOptions {
  onlineIntervalMs?: number;
  offlineIntervalMs?: number;
  timer?: MonitorTimer;
}

export interface RunnerMonitor {
  getStatus(): RunnerStatus;
  subscribe(listener: (s: RunnerStatus) => void): () => void;
  /** Begin polling (idempotent). */
  start(): void;
  stop(): void;
  /** Check now (e.g. right before a run, or "Check again"); resolves with the new status. */
  check(): Promise<RunnerStatus>;
  /** A call failed because the runner is unreachable: go offline without waiting for a poll. */
  reportOffline(error: string): void;
}

export const DEFAULT_ONLINE_INTERVAL_MS = 10_000;
export const DEFAULT_OFFLINE_INTERVAL_MS = 3_000;

export function createRunnerMonitor(
  client: Pick<RunnerClient, 'health'>,
  options: RunnerMonitorOptions = {},
): RunnerMonitor {
  const timer = options.timer ?? realTimer;
  const onlineMs = options.onlineIntervalMs ?? DEFAULT_ONLINE_INTERVAL_MS;
  const offlineMs = options.offlineIntervalMs ?? DEFAULT_OFFLINE_INTERVAL_MS;
  let status: RunnerStatus = { state: 'checking' };
  const listeners = new Set<(s: RunnerStatus) => void>();
  let running = false;
  let handle: unknown;
  let inFlight: Promise<RunnerStatus> | null = null;

  const set = (next: RunnerStatus) => {
    status = next;
    for (const l of [...listeners]) l(status);
  };
  const schedule = () => {
    if (!running) return;
    if (handle !== undefined) timer.clearTimeout(handle);
    handle = timer.setTimeout(
      () => {
        handle = undefined;
        void check();
      },
      status.state === 'online' ? onlineMs : offlineMs,
    );
  };

  function check(): Promise<RunnerStatus> {
    if (inFlight) return inFlight;
    inFlight = client
      .health()
      .then(
        (health): RunnerStatus =>
          health.ready
            ? { state: 'online', health, checkedAt: timer.now() }
            : { state: 'offline', error: 'The runner is starting up', checkedAt: timer.now() },
        (e: unknown): RunnerStatus => ({
          state: 'offline',
          error: isRunnerError(e) || e instanceof Error ? e.message : String(e),
          checkedAt: timer.now(),
        }),
      )
      .then((next) => {
        inFlight = null;
        set(next);
        schedule();
        return next;
      });
    return inFlight;
  }

  return {
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      if (running) return;
      running = true;
      void check();
    },
    stop() {
      running = false;
      if (handle !== undefined) timer.clearTimeout(handle);
      handle = undefined;
    },
    check,
    reportOffline(error) {
      set({ state: 'offline', error, checkedAt: timer.now() });
      schedule();
    },
  };
}
