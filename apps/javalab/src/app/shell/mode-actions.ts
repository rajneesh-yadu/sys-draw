/**
 * Starting a mode on something (J20): from the mode switcher's picker, the palette or a Progress
 * page suggestion. A practice item opens its existing board when there is one, else a new board;
 * Predict keeps one board and loads the chosen question onto it.
 */
import type { DispatchResult } from '@repo/platform';
import type { ModeId, Practice } from '@/core';
import {
  modeRegistry,
  PRACTICE_KIND_OF_MODE,
  practiceBoardFiles,
  practiceTarget,
  targetTitle,
} from '@/modes';
import type { JavaLabRegistry } from '@/registry';
import type { WorkspaceStore } from '../workspace';

export type ModeSwitch =
  /** Done in place (the board already fits the mode). */
  | { kind: 'switched' }
  /** Pick what to practise. */
  | { kind: 'pick'; mode: ModeId }
  | { kind: 'error'; reason: string };

/** What choosing `mode` in the switcher does on the active board. */
export function switchMode(store: WorkspaceStore, mode: ModeId): ModeSwitch {
  const s = store.getState();
  const board = s.data.boards[s.activeBoardId];
  if (!board) return { kind: 'error', reason: 'No board is open' };
  if (board.mode === mode) return { kind: 'switched' };
  const fits =
    mode === 'sandbox' ||
    ((mode === 'guided-lld' || mode === 'interview') && board.problem !== undefined) ||
    (board.practice !== undefined &&
      (PRACTICE_KIND_OF_MODE[mode] ?? []).includes(board.practice.kind));
  if (!fits) return { kind: 'pick', mode };
  const r = s.setMode(board.id, mode);
  return r.ok ? { kind: 'switched' } : { kind: 'error', reason: r.reason };
}

export const modeLabel = (mode: string) => modeRegistry.get(mode)?.label ?? mode;

/** Open (or create) the board for practising `id` in `mode`. LLD problems are not handled here. */
export function startPracticeItem(
  store: WorkspaceStore,
  registry: JavaLabRegistry,
  mode: ModeId,
  kind: Practice['kind'],
  id: string,
): DispatchResult {
  const target = practiceTarget(registry, { kind, id });
  if (!target) return { ok: false, reason: `Nothing to practise called "${id}"` };
  const s = store.getState();
  const boards = Object.values(s.data.boards);
  const input = {
    name: `${modeLabel(mode)}: ${targetTitle(target)}`,
    kind,
    id,
    files: practiceBoardFiles(target),
  };
  if (kind === 'quiz') {
    const board = boards.find((b) => b.mode === 'predict' && b.practice?.kind === 'quiz');
    if (board) {
      if (board.practice?.id !== id) {
        const r = s.loadPractice(board.id, input);
        if (!r.ok) return r;
      }
      s.selectBoard(board.id);
      return { ok: true };
    }
  } else {
    const board = boards.find(
      (b) => b.mode === mode && b.practice?.kind === kind && b.practice.id === id,
    );
    if (board) {
      s.selectBoard(board.id);
      return { ok: true };
    }
  }
  return s.startPractice({ ...input, mode });
}

/** Practice kind of a picker item or suggestion: Refactor works on a pattern's exercise. */
export const practiceKindFor = (mode: ModeId, kind: string): Practice['kind'] =>
  mode === 'refactor' ? 'refactor' : (kind as Practice['kind']);
