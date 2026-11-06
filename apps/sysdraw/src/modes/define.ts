/** `defineMode`: validates a mode controller entry at load time — the platform mode framework (M01). */
import {
  defineMode as platformDefineMode,
  isModeController as platformIsModeController,
} from '@repo/platform';
import type { AnyModeController, ModeController } from './types';

export { ModeDefinitionError } from '@repo/platform';

export function defineMode<S>(controller: ModeController<S>): ModeController<S> {
  return platformDefineMode(controller);
}

export function isModeController(v: unknown): v is AnyModeController {
  return platformIsModeController(v);
}
