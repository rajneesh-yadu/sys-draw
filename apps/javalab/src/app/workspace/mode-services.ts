/**
 * Modes in the app (J20): the platform mode store and the shared progress store, React access
 * to them, and the `ModeDriver` that runs the modes host for the active board — it calls sync /
 * tick / act and performs the controllers' effects with the workspace store, the trace sessions
 * and the runner. `ModeHostRunner` (ModeHostRunner.tsx) feeds it from React.
 */
import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import {
  browserProgressStorage,
  createModeStoreOf,
  createProgressStore,
  parseProgress,
  type Attempt,
  type ModeAction,
  type ModeSessionOf,
  type ModeStoreStateOf,
  type ProgressStore,
} from '@repo/platform';
import type { ModeId } from '@/core';
import {
  createModeHost,
  drawPracticeSet,
  findPredictItem,
  predictItems,
  recordSetAnswer,
  modeRegistry,
  practiceBoardFiles,
  practiceTarget,
  targetTitle,
  type ModeContext,
  type ModeEffect,
  type ModeHost,
} from '@/modes';
import { registry as defaultRegistry, type JavaLabRegistry } from '@/registry';
import type { DrawerTab } from '../prefs';
import { runPracticeTests } from './practice-runs';
import type { RunnerServices } from './runs';
import type { WorkspaceStore } from './store';
import { codeChangedSince, type TraceSessionsStore } from './trace-sessions';

/** JavaLab's attempts live under this localStorage key (SysDraw uses `sysdraw.progress`). */
export const PROGRESS_KEY = 'javalab.progress';
/** SysDraw's progress, read-only, for the shared Progress page. */
export const SYSDRAW_PROGRESS_KEY = 'sysdraw.progress';

export interface ModeServices {
  modeStore: StoreApi<ModeStoreStateOf<ModeId>>;
  progress: ProgressStore;
  /** Other apps' attempts (read when the Progress page opens). */
  otherApps(): { app: string; attempts: Attempt[] }[];
  registry: JavaLabRegistry;
  /** Clock (tests pass a fake). */
  now(): number;
  /** Random source for practice sets, in [0, 1) (tests pass a fixed one). */
  random(): number;
}

export function createModeServices(
  options: {
    progress?: ProgressStore;
    otherApps?: () => { app: string; attempts: Attempt[] }[];
    registry?: JavaLabRegistry;
    now?: () => number;
    random?: () => number;
  } = {},
): ModeServices {
  return {
    modeStore: createModeStoreOf<ModeId>(),
    progress: options.progress ?? createProgressStore(browserProgressStorage(PROGRESS_KEY)),
    otherApps:
      options.otherApps ??
      (() => [
        {
          app: 'SysDraw',
          attempts: parseProgress(browserProgressStorage(SYSDRAW_PROGRESS_KEY).load()).file
            .attempts,
        },
      ]),
    registry: options.registry ?? defaultRegistry,
    now: options.now ?? (() => Date.now()),
    random: options.random ?? Math.random,
  };
}

/** Open the Learn board of a lesson (the existing one if there is one), e.g. from a Predict answer. */
export function openLesson(
  workspace: WorkspaceStore,
  registry: JavaLabRegistry,
  lessonId: string,
): { ok: boolean; reason?: string } {
  const target = practiceTarget(registry, { kind: 'lesson', id: lessonId });
  if (!target) return { ok: false, reason: `No lesson called "${lessonId}"` };
  const s = workspace.getState();
  const board = Object.values(s.data.boards).find(
    (b) => b.mode === 'learn' && b.practice?.kind === 'lesson' && b.practice.id === lessonId,
  );
  if (board) {
    s.selectBoard(board.id);
    return { ok: true };
  }
  return s.startPractice({
    name: `Learn: ${targetTitle(target)}`,
    mode: 'learn',
    kind: 'lesson',
    id: lessonId,
    files: practiceBoardFiles(target),
  });
}

export const ModeServicesContext = createContext<ModeServices | null>(null);

export function useModeServices(): ModeServices {
  const s = useContext(ModeServicesContext);
  if (!s) throw new Error('ModeServicesContext is missing (the shell provides it)');
  return s;
}

/** The running mode session of the active board (null before the host runs). */
export function useModeSession(): ModeSessionOf<ModeId> | null {
  return useStore(useModeServices().modeStore, (s) => s.session);
}

/** Send a panel action to the active controller. */
export function useModeAct(): (action: ModeAction) => void {
  return useStore(useModeServices().modeStore, (s) => s.act);
}

export function useAttempts(): Attempt[] {
  return useStore(useModeServices().progress, (s) => s.attempts);
}

/**
 * The mode host bound to the app: keeps the latest context, performs effects with the workspace
 * store, the trace sessions and the runner, installs the panels' `act`, and ticks the clock.
 * Plain object (not React state), so the component only feeds it.
 */
export class ModeDriver {
  private readonly host: ModeHost;
  private ctx: Omit<ModeContext, 'nowMs'> | null = null;
  private lastRunKey = '';
  private lastItemKey = '';
  private onResult: (tab: DrawerTab) => void = () => {};
  private onError: (message: string) => void = () => {};
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly deps: {
      services: ModeServices;
      workspace: WorkspaceStore;
      sessions: TraceSessionsStore;
      runner: RunnerServices;
    },
  ) {
    this.host = createModeHost({
      modes: modeRegistry,
      store: deps.services.modeStore,
      progress: deps.services.progress,
      perform: (effect, c) => this.perform(effect, c),
    });
  }

  setCallbacks(onResult: (tab: DrawerTab) => void, onError: (message: string) => void): void {
    this.onResult = onResult;
    this.onError = onError;
  }

  private now(): ModeContext {
    return { ...this.ctx!, nowMs: this.deps.services.now() };
  }

  /** New context from the component (board, model, review, player, attempts). */
  update(ctx: Omit<ModeContext, 'nowMs'>): void {
    this.ctx = ctx;
    const b = ctx.board;
    const itemKey = `${b.id}|${b.practice?.id ?? ''}|${b.practice?.startedAt ?? ''}`;
    if (itemKey !== this.lastItemKey) {
      this.lastItemKey = itemKey;
      // Another practice item on the board (Predict's next question): drop a player of other code.
      const p = this.deps.sessions.getState().players[b.id];
      if (p && codeChangedSince(p.trace, b.files)) this.deps.sessions.getState().close(b.id);
    }
    const runKey = b.practice?.lastRun?.at ?? b.problem?.lastRun?.at ?? '';
    const why = runKey !== this.lastRunKey ? 'sim' : 'graph';
    this.lastRunKey = runKey;
    this.host.sync(this.now(), why);
  }

  /** Install `act` and the clock; returns the stop function. */
  start(): () => void {
    const { modeStore } = this.deps.services;
    modeStore.setState({
      act: (a: ModeAction) => {
        if (this.ctx) this.host.act(a, this.now());
      },
    });
    this.timer = setInterval(() => {
      if (this.ctx) this.host.tick(this.now());
    }, 1000);
    return () => {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      modeStore.setState({ act: () => {}, session: null });
    };
  }

  private report(r: { ok: boolean; reason?: string }) {
    if (!r.ok && r.reason) this.onError(r.reason);
  }

  /** Carry out one controller effect. Store updates are synchronous; trace loads and runs are not. */
  private perform(effect: ModeEffect, c: ModeContext): void {
    const { workspace, sessions, runner, services } = this.deps;
    const { registry } = services;
    const ws = workspace.getState();
    const id = c.board.id;
    const nowIso = () => new Date(services.now()).toISOString();
    switch (effect.type) {
      case 'answer': {
        const quiz = findPredictItem(registry, effect.quizId)?.quiz;
        return this.report(
          ws.updatePractice(id, (p) => ({
            ...p,
            answers: {
              ...p.answers,
              [effect.quizId]: [...(p.answers[effect.quizId] ?? []), effect.option],
            },
            ...(p.set && quiz
              ? { set: recordSetAnswer(p.set, effect.quizId, effect.option === quiz.answer) }
              : {}),
          })),
        );
      }
      case 'start-set': {
        const set = drawPracticeSet(
          predictItems(registry),
          effect.topic,
          effect.size,
          services.random,
        );
        const item = set && findPredictItem(registry, set.ids[0]!);
        if (!set || !item) return this.onError('No questions on this topic yet');
        sessions.getState().close(id);
        return this.report(
          ws.loadPractice(id, {
            name: `Predict: ${targetTitle({ kind: 'quiz', item })}`,
            kind: 'quiz',
            id: item.quiz.id,
            files: practiceBoardFiles({ kind: 'quiz', item }),
            set,
          }),
        );
      }
      case 'open-lesson':
        return this.report(openLesson(workspace, registry, effect.lessonId));
      case 'reached':
        return this.report(
          ws.updatePractice(id, (p) =>
            (p.furthestStep ?? 0) >= effect.step ? p : { ...p, furthestStep: effect.step },
          ),
        );
      case 'reveal-hint':
        return this.report(ws.updatePractice(id, (p) => ({ ...p, hints: p.hints + 1 })));
      case 'complete':
        return this.report(
          ws.updatePractice(id, (p) => (p.completedAt ? p : { ...p, completedAt: nowIso() })),
        );
      case 'open-trace': {
        const t = c.board.practice && practiceTarget(registry, c.board.practice);
        const ref =
          t?.kind === 'lesson' || t?.kind === 'pattern'
            ? { ownerId: t.item.id, path: undefined }
            : t?.kind === 'quiz'
              ? t.item.trace
              : undefined;
        if (!ref) return;
        const itemId = c.board.practice?.id;
        registry
          .loadTrace(ref.ownerId, ref.path)
          .then((trace) => {
            // still the same board and item?
            if (workspace.getState().data.boards[id]?.practice?.id === itemId) {
              sessions.getState().open(id, trace);
            }
          })
          .catch((e: unknown) => this.onError(e instanceof Error ? e.message : String(e)));
        return;
      }
      case 'load-quiz': {
        const item = findPredictItem(registry, effect.quizId);
        if (!item) return;
        sessions.getState().close(id);
        return this.report(
          ws.loadPractice(id, {
            name: `Predict: ${targetTitle({ kind: 'quiz', item })}`,
            kind: 'quiz',
            id: item.quiz.id,
            files: practiceBoardFiles({ kind: 'quiz', item }),
          }),
        );
      }
      case 'run-checks':
        void runPracticeTests(
          {
            client: runner.client,
            monitor: runner.monitor,
            runs: runner.runs,
            workspace,
            sessions,
          },
          id,
          registry,
        ).then((r) => {
          if (r.tab) this.onResult(r.tab);
        });
        return;
      case 'start-interview':
        return this.report(
          ws.updateProblem(id, (p) =>
            p.interview
              ? p
              : {
                  ...p,
                  interview: {
                    startedAt: nowIso(),
                    durationMs: effect.durationMs,
                    schedule: effect.schedule,
                  },
                },
          ),
        );
      case 'start-follow-up': {
        const problem = registry.lldProblems().find((p) => p.id === c.board.problem?.problemId);
        const fu = problem?.followUps.find((f) => f.id === effect.id);
        const now = workspace.getState().data.boards[id]?.problem;
        if (fu && now && !now.followUps.some((f) => f.id === fu.id)) {
          this.report(ws.startFollowUp(id, fu));
        }
        return;
      }
      case 'finish-interview':
        return this.report(
          ws.updateProblem(id, (p) =>
            !p.interview || p.interview.finishedAt
              ? p
              : { ...p, interview: { ...p.interview, finishedAt: nowIso(), score: effect.score } },
          ),
        );
    }
  }
}
