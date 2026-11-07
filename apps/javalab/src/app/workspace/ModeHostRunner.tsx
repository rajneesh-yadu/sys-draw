/** Feeds the ModeDriver (mode-services.ts) with the active board's context from React (J20). */
import { useEffect, useState } from 'react';
import { usePlayer } from '@/views';
import type { DrawerTab } from '../prefs';
import { useBoardModel, useBoardReview } from './code-model';
import { useWorkspace, useWorkspaceStore } from './context';
import { ModeDriver, useAttempts, useModeServices } from './mode-services';
import { useRunnerServices } from './runs';
import { activeBoard } from './store';
import { useBoardPlayer, useTraceSessionsStore } from './trace-sessions';

/**
 * Drives the mode host for the active board. Render it once, inside the workspace, runner,
 * trace-session and board-model providers.
 */
export function ModeHostRunner({
  onResult,
  onError,
}: {
  /** Open a drawer tab (the Tests tab after a run). */
  onResult(tab: DrawerTab): void;
  onError(message: string): void;
}) {
  const services = useModeServices();
  const workspace = useWorkspaceStore();
  const sessions = useTraceSessionsStore();
  const runner = useRunnerServices();
  const [driver] = useState(() => new ModeDriver({ services, workspace, sessions, runner }));
  const board = useWorkspace(activeBoard);
  const model = useBoardModel();
  const review = useBoardReview();
  const snap = usePlayer(useBoardPlayer(board.id));
  const attempts = useAttempts();
  const index = snap?.index;
  const count = snap?.count;

  useEffect(() => driver.setCallbacks(onResult, onError), [driver, onResult, onError]);
  useEffect(() => driver.start(), [driver]);
  useEffect(() => {
    driver.update({
      board,
      registry: services.registry,
      model,
      review,
      player: index !== undefined && count !== undefined ? { index, count } : undefined,
      attempts,
    });
  }, [driver, services, board, model, review, index, count, attempts]);
  return null;
}
