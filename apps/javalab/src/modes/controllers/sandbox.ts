/** Sandbox: write any Java, see the diagram, run and trace it. No goal, nothing recorded. */
import { defineMode } from '@repo/platform';
import type { ModeContext, ModeStateBase } from '../types';

export type SandboxState = ModeStateBase;

const idle = (): SandboxState => ({ effects: [] });

export default defineMode<SandboxState, ModeContext, 'sandbox'>({
  id: 'sandbox',
  label: 'Sandbox',
  description: 'Free play: write any Java, see the diagram, run and trace it.',
  help: 'Every view and the runner are available; nothing is scored.',
  success: 'None; free play.',
  order: 2,
  hintsAllowed: true,
  wantsProblem: false,
  onEnter: idle,
  onGraphChange: (s) => s,
  onSimResult: (s) => s,
  isComplete: () => false,
  subject: () => undefined,
});
