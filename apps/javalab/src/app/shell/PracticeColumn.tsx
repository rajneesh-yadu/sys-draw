/**
 * Right column of a practice board (J20): the panel of the board's mode — Learn, Predict, Debug
 * or Refactor — fed with the running mode session.
 */
import {
  DebugPanel,
  LearnPanel,
  PredictPanel,
  RefactorPanel,
  type DebugState,
  type LearnState,
  type PredictState,
  type RefactorState,
} from '@/modes';
import type { CodeBoard } from '@/core';
import { isBusy, useBoardPlayer, useBoardRun, useModeAct, useModeSession } from '../workspace';
import { useShortcuts } from './shortcuts';

export function PracticeColumn({ board }: { board: CodeBoard }) {
  const session = useModeSession();
  const act = useModeAct();
  const run = useBoardRun(board.id);
  const player = useBoardPlayer(board.id);
  const ready = session?.boardId === board.id && session.modeId === board.mode;
  // Predict keys (J21): 1–9 answer, N moves on (or starts a new set once the set is done).
  const predict = ready && board.mode === 'predict' ? (session.state as PredictState) : null;
  useShortcuts({
    ...Object.fromEntries(
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [
        `predict.option.${n}`,
        () => {
          const option = predict?.item?.quiz.options?.[n - 1];
          if (!predict || predict.answered || option === undefined) return false;
          act({ type: 'answer', option });
          return true;
        },
      ]),
    ),
    'predict.next': () => {
      if (!predict) return false;
      act({ type: predict.set?.done ? 'new-set' : 'next' });
      return true;
    },
  });
  return (
    <aside
      aria-label="Practice"
      data-testid="practice-column"
      data-mode={board.mode}
      className="flex w-80 shrink-0 flex-col overflow-auto border-l border-slate-200 p-3 dark:border-slate-800"
    >
      {!ready ? (
        <p className="text-xs text-slate-500">Loading…</p>
      ) : board.mode === 'learn' ? (
        <LearnPanel state={session.state as LearnState} act={act} hasPlayer={player !== null} />
      ) : board.mode === 'predict' ? (
        <PredictPanel state={session.state as PredictState} act={act} />
      ) : board.mode === 'debug' ? (
        <DebugPanel
          state={session.state as DebugState}
          act={act}
          running={isBusy(run)}
          runMessage={run?.message}
        />
      ) : board.mode === 'refactor' ? (
        <RefactorPanel
          state={session.state as RefactorState}
          act={act}
          running={isBusy(run)}
          runMessage={run?.message}
        />
      ) : null}
    </aside>
  );
}
