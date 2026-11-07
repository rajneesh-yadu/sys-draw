/**
 * Interview mode timing (J20): a 45-minute attempt on an LLD problem, no hints, follow-ups that
 * arrive at set times. The schedule is fixed when the interview starts and saved on the board.
 */
import type { Interview, LldProblem } from '@/core';

export const INTERVIEW_MS = 45 * 60_000;
/** The first follow-up arrives after 20 minutes, the next ones every 8 minutes. */
export const FIRST_FOLLOW_UP_MS = 20 * 60_000;
export const FOLLOW_UP_EVERY_MS = 8 * 60_000;
/** No follow-up arrives in the last 5 minutes. */
export const LAST_FOLLOW_UP_GAP_MS = 5 * 60_000;

/** When each follow-up arrives, in the problem's order. */
export function interviewSchedule(
  problem: Pick<LldProblem, 'followUps'>,
  durationMs = INTERVIEW_MS,
): { id: string; atMs: number }[] {
  const latest = Math.max(0, durationMs - LAST_FOLLOW_UP_GAP_MS);
  const first = Math.min(FIRST_FOLLOW_UP_MS, latest);
  return problem.followUps.map((f, i) => ({
    id: f.id,
    atMs: Math.min(latest, first + i * FOLLOW_UP_EVERY_MS),
  }));
}

export interface InterviewClock {
  elapsedMs: number;
  remainingMs: number;
  /** The time is up (or the user finished). */
  over: boolean;
  /** Follow-ups whose time has come. */
  due: string[];
  /** The next follow-up still to come, and in how long. */
  next?: { id: string; inMs: number } | undefined;
}

export function interviewClock(interview: Interview, nowMs: number): InterviewClock {
  const start = Date.parse(interview.startedAt);
  const end = interview.finishedAt ? Date.parse(interview.finishedAt) : nowMs;
  const elapsedMs = Math.max(0, Math.min(end, nowMs) - start);
  const remainingMs = Math.max(0, interview.durationMs - elapsedMs);
  const due = interview.schedule.filter((s) => s.atMs <= elapsedMs).map((s) => s.id);
  const upcoming = interview.schedule.find((s) => s.atMs > elapsedMs);
  return {
    elapsedMs,
    remainingMs,
    over: interview.finishedAt !== undefined || remainingMs === 0,
    due,
    next:
      upcoming && !interview.finishedAt
        ? { id: upcoming.id, inMs: upcoming.atMs - elapsedMs }
        : undefined,
  };
}

/** "44:59" (minutes:seconds). */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
