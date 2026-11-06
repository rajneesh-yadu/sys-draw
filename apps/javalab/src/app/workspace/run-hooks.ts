/** React hooks over the runner services (J10). */
import { useSyncExternalStore } from 'react';
import type { RunnerMonitor, RunnerStatus } from '@/runner-client';
import type { DrawerTab } from '../prefs';
import { useWorkspaceStore } from './context';
import { runBoard, useRunnerServices, type RunKind, type RunOptions } from './runs';
import { useTraceSessionsStore } from './trace-sessions';

export function useRunnerStatus(monitor: RunnerMonitor): RunnerStatus {
  return useSyncExternalStore(monitor.subscribe, monitor.getStatus, monitor.getStatus);
}

/** Starts runs on a board; `onResult` opens the drawer tab that shows the result. */
export function useStartRun(onResult: (tab: DrawerTab) => void) {
  const services = useRunnerServices();
  const workspace = useWorkspaceStore();
  const sessions = useTraceSessionsStore();
  return (boardId: string, kind: RunKind, options?: RunOptions) => {
    void runBoard(
      {
        client: services.client,
        monitor: services.monitor,
        runs: services.runs,
        workspace,
        sessions,
      },
      boardId,
      kind,
      options,
    ).then((r) => {
      if (r.tab) onResult(r.tab);
    });
  };
}
