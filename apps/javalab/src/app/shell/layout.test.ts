/** J22: the pure layout rules and the per-board `setShellLayout` store action. */
import { describe, expect, it } from 'vitest';
import {
  CodeBoardSchema,
  decodeWorkspace,
  DEFAULT_SPLIT,
  DRAWER_TABS,
  SPLIT_MAX,
  SPLIT_MIN,
  type WorkspaceDeps,
} from '@/core';
import { activeBoard, createWorkspaceStore } from '../workspace';
import {
  clampSplit,
  MIN_PANE_PX,
  moveTab,
  normalizeOrder,
  resolveLayout,
  roundSplit,
} from './layout';

describe('layout rules', () => {
  it('resolves defaults: both docks open, even split, default tab order', () => {
    expect(resolveLayout(undefined)).toEqual({
      leftOpen: true,
      rightOpen: true,
      split: DEFAULT_SPLIT,
      order: [...DRAWER_TABS],
      drawerTab: undefined,
    });
    const saved = resolveLayout({ leftOpen: false, split: 0.7, drawerTab: 'tests' });
    expect(saved).toMatchObject({
      leftOpen: false,
      rightOpen: true,
      split: 0.7,
      drawerTab: 'tests',
    });
  });

  it('completes a saved tab order: drops repeats, appends missing tabs in default order', () => {
    expect(normalizeOrder(['console', 'memory', 'console'])).toEqual([
      'console',
      'memory',
      'sequence',
      'collections',
      'threads',
      'tests',
      'findings',
    ]);
    expect(normalizeOrder(undefined)).toEqual([...DRAWER_TABS]);
  });

  it('moves a tab to a clamped index and leaves unknown tabs alone', () => {
    expect(moveTab(DRAWER_TABS, 'memory', 2).slice(0, 3)).toEqual([
      'sequence',
      'collections',
      'memory',
    ]);
    expect(moveTab(DRAWER_TABS, 'findings', -4)[0]).toBe('findings');
    expect(moveTab(DRAWER_TABS, 'memory', 99).at(-1)).toBe('memory');
    expect(moveTab(DRAWER_TABS, 'memory', 0)).toEqual([...DRAWER_TABS]);
  });

  it('clamps the split to the limits and to a usable pane width', () => {
    expect(clampSplit(0.01)).toBe(SPLIT_MIN);
    expect(clampSplit(0.99)).toBe(SPLIT_MAX);
    expect(clampSplit(Number.NaN)).toBe(DEFAULT_SPLIT);
    // 1000 px wide: neither pane under MIN_PANE_PX (24%)
    expect(clampSplit(0.1, 1000)).toBeCloseTo(MIN_PANE_PX / 1000);
    expect(clampSplit(0.95, 1000)).toBeCloseTo(1 - MIN_PANE_PX / 1000);
    // too narrow for two minimum panes: only the fraction limits apply
    expect(clampSplit(0.5, 400)).toBe(0.5);
    expect(roundSplit(0.5 + 0.05 + 0.05 + 0.05)).toBe(0.65);
  });
});

function setup() {
  let n = 0;
  const deps: WorkspaceDeps = {
    newId: (k) => `${k}_${++n}`,
    now: () => '2026-11-07T00:00:00.000Z',
  };
  const d = decodeWorkspace(null, deps);
  const store = createWorkspaceStore({ data: d.data, activeBoardId: d.activeBoardId }, deps);
  return { s: () => store.getState(), id: d.activeBoardId };
}

describe('setShellLayout', () => {
  it('merges fields, ignores unchanged values and resets a field with undefined', () => {
    const { s, id } = setup();
    const board = () => activeBoard(s());
    expect(board().shell).toBeUndefined();
    expect(s().setShellLayout(id, { leftOpen: false, split: 0.6 })).toEqual({ ok: true });
    expect(board().shell).toEqual({ leftOpen: false, split: 0.6 });

    const before = s().data;
    s().setShellLayout(id, { leftOpen: false, split: 0.6 });
    expect(s().data).toBe(before); // nothing changed: same state object

    s().setShellLayout(id, { split: undefined, drawerOrder: ['findings', 'memory'] });
    expect(board().shell).toEqual({ leftOpen: false, drawerOrder: ['findings', 'memory'] });
    expect(s().setShellLayout('nope', { leftOpen: true }).ok).toBe(false);
  });

  it('is a view setting: not undoable and the board still validates', () => {
    const { s, id } = setup();
    s().setShellLayout(id, { rightOpen: false, drawerTab: 'tests' });
    expect(s().history[id]?.past ?? []).toHaveLength(0);
    expect(CodeBoardSchema.safeParse(activeBoard(s())).success).toBe(true);
  });

  it('is kept per board', () => {
    const { s, id } = setup();
    s().setShellLayout(id, { leftOpen: false });
    expect(s().createBoard().ok).toBe(true);
    expect(activeBoard(s()).id).not.toBe(id);
    expect(activeBoard(s()).shell).toBeUndefined();
    s().selectBoard(id);
    expect(activeBoard(s()).shell).toEqual({ leftOpen: false });
  });
});

describe('saved layout is read leniently', () => {
  it('a bad field falls back to its default instead of failing the board', () => {
    const { s } = setup();
    const board = activeBoard(s());
    const parsed = CodeBoardSchema.safeParse({
      ...board,
      shell: { leftOpen: 'yes', split: 7, drawerTab: 'nope', drawerOrder: 'x', rightOpen: false },
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.shell).toEqual({ rightOpen: false });
    const garbage = CodeBoardSchema.safeParse({ ...board, shell: 42 });
    expect(garbage.success && garbage.data.shell).toBeUndefined();
  });
});
