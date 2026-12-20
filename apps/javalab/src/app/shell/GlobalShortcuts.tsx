/**
 * The shell-wide shortcut handlers (J21): run / trace / test the active board, drive its trace
 * player, toggle the drawer and pick its tabs, focus the palette search, open the help. The
 * Predict keys live in PracticeColumn, next to the panel they act on.
 */
import { useEffect, useState } from 'react';
import { DRAWER_TABS, type DrawerTab } from '../prefs';
import { SPLIT_STEP, clampSplit, moveTab, roundSplit, type BoardLayout } from './layout';
import { splitTestFiles } from '@/runner-client';
import {
  activeBoard,
  isBusy,
  useBoardPlayer,
  useBoardRun,
  useStartRun,
  useWorkspace,
} from '../workspace';
import { useShortcuts } from './shortcuts';

const searchInput = () =>
  document.querySelector<HTMLInputElement>('[data-testid="palette"] input[type="search"]');

export function GlobalShortcuts({
  onResult,
  drawerOpen,
  onDrawer,
  onTab,
  onHelp,
  onSearchSection,
  layout,
}: {
  /** The active board's layout (docks, split, tab order). */
  layout: BoardLayout;
  onResult: (tab: DrawerTab) => void;
  drawerOpen: boolean;
  onDrawer: (open: boolean) => void;
  onTab: (tab: DrawerTab) => void;
  onHelp: () => void;
  /** Switch the palette to a section that has a search field. */
  onSearchSection: () => void;
}) {
  const [focusSearch, setFocusSearch] = useState(0);
  useEffect(() => {
    if (focusSearch > 0) searchInput()?.focus();
  }, [focusSearch]);
  const board = useWorkspace(activeBoard);
  const run = useBoardRun(board.id);
  const player = useBoardPlayer(board.id);
  const start = useStartRun(onResult);
  const busy = isBusy(run);
  const hasTests = splitTestFiles(board.files).tests.length > 0;

  // Player keys only when a trace is open: otherwise F8 etc. stay the editor's.
  const withPlayer = (f: (p: NonNullable<typeof player>) => void) => () =>
    player !== null && (f(player), true);
  const nudge = (d: number) => {
    const width = document
      .querySelector('[data-testid="center-split"]')
      ?.getBoundingClientRect().width;
    layout.set({ split: roundSplit(clampSplit(layout.split + d, width)) });
    return true;
  };
  /** Moves the drawer tab that has the keyboard focus; false (key passes on) when none has. */
  const moveFocusedTab = (d: -1 | 1) => {
    const el = document.activeElement?.closest<HTMLElement>('[role="tab"][data-drawer-tab]');
    const tab = el?.dataset.drawerTab as DrawerTab | undefined;
    if (!tab || !DRAWER_TABS.includes(tab)) return false;
    const to = layout.order.indexOf(tab) + d;
    if (to < 0 || to >= layout.order.length) return true; // already at the end
    layout.set({ drawerOrder: moveTab(layout.order, tab, to) });
    return true;
  };
  useShortcuts({
    'run.run': () => !busy && (start(board.id, 'run'), true),
    'run.trace': () => !busy && (start(board.id, 'trace'), true),
    'run.test': () => !busy && hasTests && (start(board.id, 'test'), true),
    'player.over': withPlayer((p) => p.stepOver()),
    'player.into': withPlayer((p) => p.stepInto()),
    'player.out': withPlayer((p) => p.stepOut()),
    'player.back': withPlayer((p) => p.stepBack()),
    'player.continue': withPlayer((p) => p.continue()),
    'player.reverse': withPlayer((p) => p.reverseContinue()),
    'player.play': withPlayer((p) => p.toggle()),
    'layout.drawer': () => onDrawer(!drawerOpen),
    ...Object.fromEntries(DRAWER_TABS.map((tab) => [`layout.tab.${tab}`, () => onTab(tab)])),
    'layout.docks': () => {
      const open = !(layout.leftOpen || layout.rightOpen);
      layout.set({ leftOpen: open, rightOpen: open });
      return true;
    },
    'layout.dock.left': () => (layout.set({ leftOpen: !layout.leftOpen }), true),
    'layout.dock.left.mod': () => (layout.set({ leftOpen: !layout.leftOpen }), true),
    'layout.dock.left.bracket': () => (layout.set({ leftOpen: !layout.leftOpen }), true),
    'layout.dock.right': () => (layout.set({ rightOpen: !layout.rightOpen }), true),
    'layout.dock.right.mod': () => (layout.set({ rightOpen: !layout.rightOpen }), true),
    'layout.dock.right.bracket': () => (layout.set({ rightOpen: !layout.rightOpen }), true),
    'layout.split.coding': () => nudge(SPLIT_STEP),
    'layout.split.workflow': () => nudge(-SPLIT_STEP),
    'layout.split.reset': () => (layout.set({ split: undefined }), true),
    'layout.tab.earlier': () => moveFocusedTab(-1),
    'layout.tab.later': () => moveFocusedTab(1),
    'layout.search': () => {
      // The Sandbox section has no list to search: open Lessons, then focus once it renders.
      if (!searchInput()) onSearchSection();
      setFocusSearch((n) => n + 1);
      return true;
    },
    'help.shortcuts': onHelp,
  });
  return null;
}
