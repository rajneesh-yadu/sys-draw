/**
 * The mode framework contract: a mode only changes what help is shown, what is locked and how
 * success is judged. Each mode is a `ModeController` with pure hooks over its own session state;
 * the app supplies the context type (what every hook sees) and its mode ids.
 */

/**
 * What a progress record is about. SysDraw uses 'problem' and 'lesson'; JavaLab (J20) adds
 * 'pattern' (Refactor exercises), 'quiz' (Predict items) and 'debug' (Debug items).
 */
export const SUBJECT_KINDS = ['problem', 'lesson', 'pattern', 'quiz', 'debug'] as const;
export type SubjectKind = (typeof SUBJECT_KINDS)[number];

export interface ModeSubject {
  kind: SubjectKind;
  id: string;
  title: string;
}

/** A user action from the mode panel; each controller defines its own `type`s. */
export interface ModeAction {
  type: string;
  [key: string]: unknown;
}

export interface ModeController<S = unknown, C = unknown, Id extends string = string> {
  id: Id;
  label: string;
  /** One line for the switcher. */
  description: string;
  /** What help the mode shows. */
  help: string;
  /** How success is judged. */
  success: string;
  /** Sort order in the switcher. */
  order: number;
  /** Whether problem hints / the reference may be shown while the session runs. */
  hintsAllowed: boolean;
  /** Offer a problem picker on a free board. */
  wantsProblem: boolean;

  onEnter(ctx: C): S;
  onGraphChange(state: S, ctx: C): S;
  onSimResult(state: S, ctx: C): S;
  /** Clock tick (about once a second), e.g. an interview timer. */
  onTick?(state: S, ctx: C): S;
  /** Panel actions (answer a step, finish, take a hint…). */
  onAction?(state: S, action: ModeAction, ctx: C): S;
  isComplete(state: S, ctx: C): boolean;
  /** 0–100 for the progress page; undefined = not scored. */
  score?(state: S, ctx: C): number | undefined;
  /** True when the runner should send the reference design's cost as an action. */
  needsReferenceCost?(state: S): boolean;
  /** What the attempt counts towards (default: the board's problem). */
  subject?(state: S, ctx: C): ModeSubject | undefined;
}

/** Any controller (state type erased) — what a mode registry holds. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyModeControllerOf<C = any, Id extends string = string> = ModeController<any, C, Id>;
