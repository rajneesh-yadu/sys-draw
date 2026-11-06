/**
 * The running mode session of the open board (a vanilla zustand store). The app's mode runner
 * fills it and installs `act`; panels read `session` and call `act`.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ModeAction, ModeSubject } from './types';

export interface ModeSessionOf<Id extends string = string> {
  boardId: string;
  modeId: Id;
  problemId: string | undefined;
  /** The controller's state (its own type; panels cast by `modeId`). */
  state: unknown;
  complete: boolean;
  /** Score when complete (0–100), if the mode scores. */
  score: number | undefined;
  subject: ModeSubject | undefined;
  /** Bumped on every state change. */
  version: number;
  /** Clock (ms) of the last change — the panels' "now". */
  atMs: number;
}

export interface ModeStoreStateOf<Id extends string = string> {
  session: ModeSessionOf<Id> | null;
  /** Send a panel action to the active controller (no-op until a runner is attached). */
  act(action: ModeAction): void;
}

export function createModeStoreOf<Id extends string = string>(): StoreApi<ModeStoreStateOf<Id>> {
  return createStore<ModeStoreStateOf<Id>>()(() => ({ session: null, act: () => {} }));
}
