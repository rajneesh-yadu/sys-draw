/** The seven mode controllers, discovered from ./controllers/*.ts (one defineMode per file). */
import { createModeRegistryOf, type ModeRegistryOf } from '@repo/platform';
import type { JavaLabModeController } from './types';

export const modeRegistry: ModeRegistryOf<JavaLabModeController> =
  createModeRegistryOf<JavaLabModeController>(
    import.meta.glob('./controllers/*.ts', { eager: true }),
  );
