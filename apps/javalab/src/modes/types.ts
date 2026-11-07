/**
 * The JavaLab side of the platform mode framework (MODES-RULES.md): what every controller hook
 * sees (`ModeContext`) and the effects a controller asks for. Controllers are pure: they derive
 * their state from the board and never write to it. When something must change (save an answer,
 * start a follow-up, run the checks) the state carries an effect, and the app's mode host
 * performs it and clears the queue.
 */
import type { Attempt, ModeController } from '@repo/platform';
import type { CodeBoard, CodeModel, ModeId, Practice, PracticeSet } from '@/core';
import type { JavaLabRegistry } from '@/registry';
import type { Review } from '@/rules';

export interface ModeContext {
  board: CodeBoard;
  registry: JavaLabRegistry;
  /** The board's parsed code and its design review (J05, J14). */
  model: CodeModel;
  review: Review;
  /** Clock (ms). */
  nowMs: number;
  /** Where the board's trace player is, if a trace is open (Learn, Predict). */
  player?: { index: number; count: number } | undefined;
  /** Attempts recorded so far (Predict streaks, weak topics). */
  attempts: readonly Attempt[];
}

export type ModeEffect =
  /** Learn / Predict: remember the option chosen for a quiz. */
  | { type: 'answer'; quizId: string; option: string }
  /** Learn: the player reached a new furthest step. */
  | { type: 'reached'; step: number }
  /** Learn / Predict: open the recorded trace on the board. */
  | { type: 'open-trace' }
  /** Predict: load another quiz onto this board. */
  | { type: 'load-quiz'; quizId: string }
  /** Predict: draw a new random practice set on this topic and load its first question (J21). */
  | { type: 'start-set'; topic: PracticeSet['topic']; size: number }
  /** Predict: open the lesson that explains a question, in Learn mode (J21). */
  | { type: 'open-lesson'; lessonId: string }
  /** Debug / Refactor: reveal one more hint. */
  | { type: 'reveal-hint' }
  /** Debug / Refactor: run the item's own tests. */
  | { type: 'run-checks' }
  /** Practice: the success condition held for the first time. */
  | { type: 'complete' }
  /** Interview: start the clock with this schedule. */
  | { type: 'start-interview'; durationMs: number; schedule: { id: string; atMs: number }[] }
  /** Interview: a follow-up is due. */
  | { type: 'start-follow-up'; id: string }
  /** Interview: stop the clock and keep the score. */
  | { type: 'finish-interview'; score: number };

/** Every controller's state has an effect queue (the host empties it). */
export interface ModeStateBase {
  effects: ModeEffect[];
}

export type JavaLabModeController<S extends ModeStateBase = ModeStateBase> = ModeController<
  S,
  ModeContext,
  ModeId
>;

/** Which practice kinds each mode works on (the mode host checks before entering). */
export const PRACTICE_KIND_OF_MODE: Partial<Record<ModeId, readonly Practice['kind'][]>> = {
  learn: ['lesson', 'pattern'],
  predict: ['quiz'],
  debug: ['debug'],
  refactor: ['refactor'],
};

/**
 * The id of the progress attempt for one mode session: the same board, mode, subject and start
 * always map to the same attempt, so re-opening a board continues its attempt.
 */
export const attemptIdOf = (
  boardId: string,
  mode: ModeId,
  subject: { kind: string; id: string },
  startedAt: string,
) => `${boardId}|${mode}|${subject.kind}:${subject.id}|${startedAt}`;
