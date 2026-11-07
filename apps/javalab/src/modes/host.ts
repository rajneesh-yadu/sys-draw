/**
 * The mode host (J20): runs the active board's mode controller and records progress. The app
 * calls `sync` whenever the board, its code model or the trace player changes, `tick` about once
 * a second and `act` for panel actions. After every hook the host publishes the state to the
 * platform mode store (panels read it), performs the state's effects through the app's
 * `perform`, and records the attempt in the shared progress store.
 */
import {
  MIN_ATTEMPT_MS,
  type ModeAction,
  type ModeRegistryOf,
  type ModeStoreStateOf,
  type ModeSubject,
  type ProgressStore,
} from '@repo/platform';
import type { StoreApi } from 'zustand/vanilla';
import type { ModeId } from '@/core';
import {
  attemptIdOf,
  type JavaLabModeController,
  type ModeContext,
  type ModeEffect,
  type ModeStateBase,
} from './types';

export interface ModeHostDeps {
  modes: ModeRegistryOf<JavaLabModeController>;
  store: StoreApi<ModeStoreStateOf<ModeId>>;
  progress: ProgressStore;
  /** Carry out one effect (store actions, trace loading, test runs). */
  perform(effect: ModeEffect, ctx: ModeContext): void;
  /** Re-record an open attempt at most this often while only time passes (default 10 s). */
  recordEveryMs?: number;
}

export interface ModeHost {
  /** The board, its model/review or the player changed (`why` = 'sim' after a run). */
  sync(ctx: ModeContext, why?: 'graph' | 'sim'): void;
  tick(ctx: ModeContext): void;
  act(action: ModeAction, ctx: ModeContext): void;
  /** The session the host runs now (its key), for tests. */
  key(): string | null;
}

/** One mode session per board, mode and practice item (or problem start). */
export function sessionKey(ctx: ModeContext): string {
  const b = ctx.board;
  const item = b.practice
    ? `${b.practice.kind}:${b.practice.id}:${b.practice.startedAt}`
    : b.problem
      ? `problem:${b.problem.problemId}:${b.problem.startedAt}`
      : '';
  return `${b.id}|${b.mode}|${item}`;
}

/** When the attempt started: the interview clock, else the practice or problem start. */
function attemptStart(ctx: ModeContext): string | undefined {
  const b = ctx.board;
  if (b.mode === 'interview') return b.problem?.interview?.startedAt;
  return b.practice?.startedAt ?? b.problem?.startedAt;
}

export function createModeHost(deps: ModeHostDeps): ModeHost {
  const every = deps.recordEveryMs ?? 10_000;
  let key: string | null = null;
  let controller: JavaLabModeController | undefined;
  let state: ModeStateBase | undefined;
  let version = 0;
  /** Per attempt id: duration already recorded before this page opened it, and when it opened. */
  const opened = new Map<string, { baseMs: number; atMs: number }>();
  let lastRecord: { id: string; json: string; atMs: number } | null = null;

  const publish = (ctx: ModeContext, effects: ModeEffect[]) => {
    if (!controller || !state) return;
    const complete = controller.isComplete(state, ctx);
    const score = controller.score?.(state, ctx);
    const subject = controller.subject?.(state, ctx);
    deps.store.setState({
      session: {
        boardId: ctx.board.id,
        modeId: controller.id,
        problemId: ctx.board.problemId,
        state,
        complete,
        score,
        subject,
        version: ++version,
        atMs: ctx.nowMs,
      },
    });
    for (const e of effects) deps.perform(e, ctx);
    record(ctx, complete, score, subject);
  };

  const record = (
    ctx: ModeContext,
    complete: boolean,
    score: number | undefined,
    subject: ModeSubject | undefined,
  ) => {
    const startedAt = attemptStart(ctx);
    if (!controller || !subject || !startedAt) return;
    const id = attemptIdOf(ctx.board.id, controller.id, subject, startedAt);
    let o = opened.get(id);
    if (!o) {
      const prior = deps.progress.getState().attempts.find((a) => a.id === id);
      o = { baseMs: prior?.durationMs ?? 0, atMs: ctx.nowMs };
      opened.set(id, o);
    }
    const prior = deps.progress.getState().attempts.find((a) => a.id === id);
    // Once finished, an attempt keeps its result (re-opening a solved board does not undo it).
    const completed = complete || prior?.completed === true;
    const durationMs = prior?.completed ? prior.durationMs : o.baseMs + (ctx.nowMs - o.atMs);
    if (!completed && durationMs < MIN_ATTEMPT_MS) return;
    const attempt = {
      id,
      subjectKind: subject.kind,
      subjectId: subject.id,
      title: subject.title,
      mode: controller.id,
      boardId: ctx.board.id,
      startedAt,
      durationMs,
      completed,
      ...(prior?.completed && prior.score !== undefined
        ? { score: prior.score }
        : score !== undefined
          ? { score }
          : {}),
    };
    // Compare everything but the duration: time passing alone re-records only every `every` ms.
    const json = JSON.stringify({ ...attempt, durationMs: 0 });
    const same = lastRecord?.id === id && lastRecord.json === json;
    if (same && ctx.nowMs - lastRecord!.atMs < every) return;
    if (same && prior?.completed) return;
    deps.progress.getState().record(attempt);
    lastRecord = { id, json, atMs: ctx.nowMs };
  };

  /** Run a hook, then publish with the effects it queued (the stored state keeps none). */
  const step = (ctx: ModeContext, next: ModeStateBase) => {
    const effects = next.effects;
    state = { ...next, effects: [] };
    publish(ctx, effects);
  };

  const enter = (ctx: ModeContext) => {
    key = sessionKey(ctx);
    controller = deps.modes.get(ctx.board.mode);
    if (!controller) {
      state = undefined;
      deps.store.setState({ session: null });
      return;
    }
    step(ctx, controller.onEnter(ctx));
  };

  return {
    sync(ctx, why = 'graph') {
      if (sessionKey(ctx) !== key || !controller || !state) return enter(ctx);
      step(
        ctx,
        why === 'sim' ? controller.onSimResult(state, ctx) : controller.onGraphChange(state, ctx),
      );
    },
    tick(ctx) {
      if (sessionKey(ctx) !== key || !controller || !state) return enter(ctx);
      step(ctx, controller.onTick ? controller.onTick(state, ctx) : state);
    },
    act(action, ctx) {
      if (sessionKey(ctx) !== key || !controller || !state) enter(ctx);
      if (!controller?.onAction || !state) return;
      step(ctx, controller.onAction(state, action, ctx));
    },
    key: () => key,
  };
}
