/**
 * The mode contract (MODES.md): six modes share one board and one engine; a mode only changes
 * what help is shown, what is locked and how success is judged. Each is a `ModeController` with
 * pure hooks over its own session state, so new modes are plug-ins (one file in controllers/).
 */
import type { ModeController as PlatformModeController } from '@repo/platform';
import type { LessonDefinition, Registry, RegistryProblemDefinition } from '@/registry';
import type { Board, Graph, Scenario, SimResult } from '@/store';

export type ModeId = Board['mode'];
export type Problem = RegistryProblemDefinition;
export type Lesson = LessonDefinition;
export type SloTarget = NonNullable<Problem['rubric'][number]['slo']>;

/** What every hook sees: the open board, its problem, the latest result and the clock. */
export interface ModeContext {
  boardId: string;
  graph: Graph;
  scenario: Scenario;
  /** The board's practice problem (undefined on a free board). */
  problem: Problem | undefined;
  /** Latest simulation result for this board (null until the first run). */
  result: SimResult | null;
  registry: Registry;
  /** Wall-clock ms (injected, so hooks stay pure and testable). */
  nowMs: number;
}

export type { ModeAction, ModeSubject } from '@repo/platform';

/** SysDraw's controllers: the platform `ModeController` over `ModeContext` and core mode ids. */
export type ModeController<S = unknown> = PlatformModeController<S, ModeContext, ModeId>;

/** Any controller (state type erased) — what the registry holds. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyModeController = ModeController<any>;
