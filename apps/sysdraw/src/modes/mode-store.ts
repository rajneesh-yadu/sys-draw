/**
 * The running mode session of the open board (modes-owned zustand store, like canvas' trace
 * store). The runner fills it and installs `act`; panels read `session` and call `act`.
 * The store itself is the platform mode framework's (M01).
 */
import { createModeStoreOf, type ModeSessionOf, type ModeStoreStateOf } from '@repo/platform';
import type { StoreApi } from 'zustand/vanilla';
import type { ModeId } from './types';

export type ModeSession = ModeSessionOf<ModeId>;
export type ModeStoreState = ModeStoreStateOf<ModeId>;
export type ModeStore = StoreApi<ModeStoreState>;

export function createModeStore(): ModeStore {
  return createModeStoreOf<ModeId>();
}
