/**
 * Workspace layout of the active board (J22): the pure rules (defaults, clamping, tab order) and
 * `useShellLayout`, which reads the board's saved `shell` field and writes changes back.
 * Everything is saved per board with the board (autosave), not per device.
 */
import { useCallback } from 'react';
import {
  DEFAULT_SPLIT,
  DRAWER_TABS,
  SPLIT_MAX,
  SPLIT_MIN,
  type DrawerTab,
  type ShellLayout,
} from '@/core';
import { activeBoard, useWorkspace, useWorkspaceStore, type ShellLayoutPatch } from '../workspace';

/** Smallest width (px) either of the Coding and Workflow panes may be dragged to. */
export const MIN_PANE_PX = 240;
/** How far one keyboard step moves the split (share of the centre width). */
export const SPLIT_STEP = 0.05;

export interface ResolvedLayout {
  leftOpen: boolean;
  rightOpen: boolean;
  split: number;
  /** Every drawer tab exactly once. */
  order: readonly DrawerTab[];
  /** The board's own tab, if it has picked one. */
  drawerTab: DrawerTab | undefined;
}

/** A saved order made complete: unknown or repeated tabs dropped, missing ones appended. */
export function normalizeOrder(saved: readonly DrawerTab[] | undefined): DrawerTab[] {
  const seen = new Set<DrawerTab>();
  for (const t of saved ?? []) if (DRAWER_TABS.includes(t)) seen.add(t);
  for (const t of DRAWER_TABS) seen.add(t);
  return [...seen];
}

/** Keep the Coding share inside SPLIT_MIN … SPLIT_MAX and, when the width is known, MIN_PANE_PX. */
export function clampSplit(split: number, widthPx?: number): number {
  let lo = SPLIT_MIN;
  let hi = SPLIT_MAX;
  if (widthPx !== undefined && widthPx > 2 * MIN_PANE_PX) {
    lo = Math.max(lo, MIN_PANE_PX / widthPx);
    hi = Math.min(hi, 1 - MIN_PANE_PX / widthPx);
  }
  if (!Number.isFinite(split)) return DEFAULT_SPLIT;
  return Math.min(hi, Math.max(lo, split));
}

/** Round to whole percents so repeated keyboard steps do not drift. */
export const roundSplit = (split: number) => Math.round(split * 100) / 100;

export function resolveLayout(shell: ShellLayout | undefined): ResolvedLayout {
  return {
    leftOpen: shell?.leftOpen ?? true,
    rightOpen: shell?.rightOpen ?? true,
    split: shell?.split ?? DEFAULT_SPLIT,
    order: normalizeOrder(shell?.drawerOrder),
    drawerTab: shell?.drawerTab,
  };
}

/** `order` with `tab` moved to index `to` (clamped). */
export function moveTab(order: readonly DrawerTab[], tab: DrawerTab, to: number): DrawerTab[] {
  const from = order.indexOf(tab);
  if (from < 0) return [...order];
  const next = order.filter((t) => t !== tab);
  next.splice(Math.min(Math.max(to, 0), next.length), 0, tab);
  return next;
}

export interface BoardLayout extends ResolvedLayout {
  boardId: string;
  set(patch: ShellLayoutPatch): void;
}

/** The active board's layout and a setter that saves into the board. */
export function useShellLayout(): BoardLayout {
  const boardId = useWorkspace((s) => activeBoard(s).id);
  const shell = useWorkspace((s) => activeBoard(s).shell);
  const store = useWorkspaceStore();
  const set = useCallback(
    (patch: ShellLayoutPatch) => void store.getState().setShellLayout(boardId, patch),
    [store, boardId],
  );
  return { ...resolveLayout(shell), boardId, set };
}
