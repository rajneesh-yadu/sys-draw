/**
 * J22 through the real shell: side docks collapse to their edge and reopen, the Coding | Workflow
 * divider resizes (mouse and keys) and resets, drawer tabs reorder by mouse and keyboard without
 * being activated, the layout survives a reload, and the shortcuts stay out of text fields.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { DRAWER_TABS, STORAGE_SCOPE } from '@/core';
import { mount } from '../mount';

const mounted: (() => void)[] = [];
afterEach(() => {
  for (const stop of mounted.splice(0)) stop();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

async function start(name: string) {
  window.history.replaceState(null, '', '/javalab');
  const el = document.createElement('div');
  document.body.append(el);
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, {
      adapter: createDexieAdapter(name, { scope: STORAGE_SCOPE }),
      delayMs: 5,
    });
  });
  await screen.findByRole('textbox', { name: /^Source of / });
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    act(() => unmount());
    el.remove();
  };
  mounted.push(stop);
  return stop;
}

const press = (k: string, init: KeyboardEventInit & { code?: string } = {}, target?: Element) =>
  act(async () => {
    fireEvent.keyDown(target ?? document.activeElement ?? document.body, { key: k, ...init });
  });
const ctrlAlt = { ctrlKey: true, altKey: true };

const dock = (side: 'left' | 'right') => screen.getByTestId(`dock-${side}`);
const split = () => screen.getByRole('separator', { name: 'Resize Coding and Workflow' });
const percent = () => Number(split().getAttribute('aria-valuenow'));
const tabNames = () =>
  within(screen.getByTestId('drawer-tabs'))
    .getAllByRole('tab')
    .map((t) => t.textContent!.replace(/\d+$/, ''));
const drawerTab = (name: string) =>
  within(screen.getByTestId('drawer-tabs')).getByRole('tab', { name });
const saved = () =>
  waitFor(() => expect(screen.getByTestId('save-status')).toHaveAttribute('data-state', 'saved'));

/** jsdom has no layout: give the split 1000 px and the drawer tabs 100 px each. */
function fakeGeometry() {
  const rect = (left: number, width: number) =>
    ({
      left,
      right: left + width,
      width,
      top: 0,
      bottom: 20,
      height: 20,
      x: left,
      y: 0,
    }) as DOMRect;
  screen.getByTestId('center-split').getBoundingClientRect = () => rect(0, 1000);
  for (const tab of within(screen.getByTestId('drawer-tabs')).getAllByRole('tab')) {
    const i = DRAWER_TABS.indexOf(tab.dataset.drawerTab as (typeof DRAWER_TABS)[number]);
    tab.getBoundingClientRect = () => rect(i * 100, 100);
  }
}

describe('side docks', () => {
  it('collapse to an icon rail at their own edge and reopen from it', async () => {
    await start('layout-docks');
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Hide left panel' }));
    expect(dock('left')).toHaveAttribute('data-open', 'false');
    expect(dock('right')).toHaveAttribute('data-open', 'true'); // independent
    // content stays mounted (state survives); the rail at the edge reopens it
    expect(within(dock('left')).getByTestId('projects-panel')).toBeInTheDocument();
    const reopen = screen.getByRole('button', { name: 'Show left panel' });
    expect(reopen).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(reopen);
    expect(dock('left')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Hide right panel' }));
    expect(dock('right')).toHaveAttribute('data-open', 'false');
    expect(dock('left')).toHaveAttribute('data-open', 'true');
  });

  it('collapsed docks show a SysDraw-style rail with section icons and a vertical title', async () => {
    await start('layout-rail');
    expect(screen.queryByTestId('dock-rail-left')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hide left panel' }));
    const rail = within(screen.getByTestId('dock-rail-left'));
    expect(rail.getByText('Projects & Palette')).toBeInTheDocument();
    fireEvent.click(rail.getByRole('button', { name: 'Show Palette' }));
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    expect(screen.queryByTestId('dock-rail-left')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Hide right panel' }));
    expect(
      within(screen.getByTestId('dock-rail-right')).getByText('Inspector'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show right panel' }));
    expect(dock('right')).toHaveAttribute('data-open', 'true');
  });

  it('the bottom drawer hides and shows from an icon button', async () => {
    await start('layout-drawer-icon');
    const drawer = screen.getByTestId('bottom-drawer');
    const wasOpen = drawer.getAttribute('data-open') === 'true';
    const toggle = screen.getByTestId('drawer-toggle');
    expect(toggle).toHaveAccessibleName(wasOpen ? 'Hide bottom drawer' : 'Show bottom drawer');
    fireEvent.click(toggle);
    expect(drawer).toHaveAttribute('data-open', String(!wasOpen));
    expect(toggle).toHaveAccessibleName(wasOpen ? 'Show bottom drawer' : 'Hide bottom drawer');
    expect(toggle).toHaveAttribute('aria-expanded', String(!wasOpen));
  });

  it('shortcuts: Ctrl+Alt+Left / Right per dock, Ctrl+\\ for both', async () => {
    await start('layout-dock-keys');
    await press('ArrowLeft', ctrlAlt, document.body);
    expect(dock('left')).toHaveAttribute('data-open', 'false');
    expect(dock('right')).toHaveAttribute('data-open', 'true');
    await press('ArrowRight', ctrlAlt, document.body);
    expect(dock('right')).toHaveAttribute('data-open', 'false');
    // both closed: Ctrl+\ opens both
    await press('\\', { ctrlKey: true }, document.body);
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    expect(dock('right')).toHaveAttribute('data-open', 'true');
    // both open: it closes both
    await press('\\', { ctrlKey: true }, document.body);
    expect(dock('left')).toHaveAttribute('data-open', 'false');
    expect(dock('right')).toHaveAttribute('data-open', 'false');

    // unified sidebar shortcuts: Ctrl+B / [ for left, Ctrl+. / ] for right
    await press('b', { ctrlKey: true, code: 'KeyB' }, document.body);
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    await press('[', { code: 'BracketLeft' }, document.body);
    expect(dock('left')).toHaveAttribute('data-open', 'false');
    await press('.', { ctrlKey: true, code: 'Period' }, document.body);
    expect(dock('right')).toHaveAttribute('data-open', 'true');
    await press(']', { code: 'BracketRight' }, document.body);
    expect(dock('right')).toHaveAttribute('data-open', 'false');
  });

  it('layout shortcuts are ignored in text fields and dialogs', async () => {
    await start('layout-ignored');
    const editor = screen.getByRole('textbox', { name: /^Source of / });
    await press('ArrowLeft', ctrlAlt, editor);
    await press('\\', { ctrlKey: true }, editor);
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    expect(dock('right')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Shortcuts' }));
    const dialog = screen.getByTestId('shortcuts-dialog');
    await press('ArrowLeft', ctrlAlt, within(dialog).getByRole('button', { name: 'Close' }));
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    // and they are listed in the help
    const help = within(dialog);
    for (const label of [
      'Show / hide both side panels',
      'Show / hide the left panel',
      'Show / hide the right panel',
      'Give Coding more room (split)',
      'Give Workflow more room (split)',
      'Restore the default Coding / Workflow split',
      'Move the focused drawer tab earlier',
      'Move the focused drawer tab later',
    ]) {
      expect(help.getByText(label), label).toBeInTheDocument();
    }
    expect(help.getByText('Ctrl+Alt+Left')).toBeInTheDocument();
    expect(help.getByText('Ctrl+\\')).toBeInTheDocument();
    expect(help.getByText('Ctrl+Shift+Right')).toBeInTheDocument();
    // existing bindings are still there
    expect(help.getByText('Ctrl+J')).toBeInTheDocument();
    expect(help.getByText('Alt+1')).toBeInTheDocument();
  });
});

describe('Coding | Workflow split', () => {
  it('drags, steps with arrows and shortcuts, and resets', async () => {
    await start('layout-split');
    fakeGeometry();
    expect(percent()).toBe(50);

    const divider = split();
    fireEvent.pointerDown(divider, { clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(divider, { clientX: 700, pointerId: 1 });
    expect(percent()).toBe(70); // live while dragging
    fireEvent.pointerUp(divider, { clientX: 700, pointerId: 1 });
    expect(percent()).toBe(70);

    // far past the edge: the Workflow pane keeps its minimum width (240 of 1000 px)
    fireEvent.pointerDown(divider, { clientX: 700, pointerId: 1 });
    fireEvent.pointerUp(divider, { clientX: 990, pointerId: 1 });
    expect(percent()).toBe(76);

    fireEvent.keyDown(divider, { key: 'ArrowLeft' });
    expect(percent()).toBe(71);
    fireEvent.keyDown(divider, { key: 'Home' });
    expect(percent()).toBe(50);
    fireEvent.pointerDown(divider, { clientX: 500, pointerId: 1 });
    fireEvent.pointerUp(divider, { clientX: 300, pointerId: 1 });
    expect(percent()).toBe(30);
    fireEvent.doubleClick(divider);
    expect(percent()).toBe(50);

    await press('ArrowUp', ctrlAlt, document.body);
    expect(percent()).toBe(55);
    await press('ArrowDown', ctrlAlt, document.body);
    await press('ArrowDown', ctrlAlt, document.body);
    expect(percent()).toBe(45);
    await press('0', { ...ctrlAlt, code: 'Digit0' }, document.body);
    expect(percent()).toBe(50);
  });
});

describe('drawer tabs', () => {
  it('Ctrl+Shift+Left / Right moves the focused tab, and only a focused tab', async () => {
    await start('layout-tab-keys');
    expect(tabNames().slice(0, 3)).toEqual(['Memory', 'Sequence', 'Collections']);

    await press('ArrowRight', { ctrlKey: true, shiftKey: true }, document.body); // nothing focused
    expect(tabNames().slice(0, 2)).toEqual(['Memory', 'Sequence']);

    act(() => drawerTab('Memory').focus());
    await press('ArrowRight', { ctrlKey: true, shiftKey: true });
    expect(tabNames().slice(0, 3)).toEqual(['Sequence', 'Memory', 'Collections']);
    await press('ArrowLeft', { ctrlKey: true, shiftKey: true });
    await press('ArrowLeft', { ctrlKey: true, shiftKey: true }); // already first: stays
    expect(tabNames()[0]).toBe('Memory');
    expect(document.activeElement).toBe(drawerTab('Memory'));
    // moving does not select
    expect(drawerTab('Memory')).toHaveAttribute('aria-selected', 'false');
  });

  it('drag reorders live, saves on release and does not activate the tab', async () => {
    await start('layout-tab-drag');
    fakeGeometry();
    const memory = drawerTab('Memory');
    expect(drawerTab('Console')).toHaveAttribute('aria-selected', 'true');

    fireEvent.pointerDown(memory, { clientX: 50, pointerId: 1 });
    fireEvent.pointerMove(memory, { clientX: 52, pointerId: 1 }); // below the threshold
    expect(tabNames()[0]).toBe('Memory');
    fireEvent.pointerMove(memory, { clientX: 260, pointerId: 1 });
    expect(tabNames().slice(0, 3)).toEqual(['Sequence', 'Collections', 'Memory']);
    fireEvent.pointerUp(memory, { clientX: 260, pointerId: 1 });
    fireEvent.click(memory); // the click a browser sends after a drag
    expect(tabNames().slice(0, 3)).toEqual(['Sequence', 'Collections', 'Memory']);
    expect(drawerTab('Memory')).toHaveAttribute('aria-selected', 'false');
    expect(drawerTab('Console')).toHaveAttribute('aria-selected', 'true');

    // a plain press without movement is still a click
    fireEvent.pointerDown(memory, { clientX: 50, pointerId: 1 });
    fireEvent.pointerUp(memory, { clientX: 50, pointerId: 1 });
    fireEvent.click(memory);
    expect(drawerTab('Memory')).toHaveAttribute('aria-selected', 'true');
    // Alt+digit still picks by name, whatever the order
    await press('5', { altKey: true, code: 'Digit5' }, document.body);
    expect(drawerTab('Console')).toHaveAttribute('aria-selected', 'true');
  });
});

describe('bottom drawer resize', () => {
  it('drags up to grow, takes keys, maximises, and keeps its size after a reload', async () => {
    const stop = await start('layout-drawer-resize');
    const handle = () => screen.getByRole('separator', { name: 'Resize bottom drawer' });
    const body = () => document.getElementById('drawer-body')!;
    // jsdom has no layout: the automatic body is "96 px" tall when the drag starts
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 300, pointerId: 1 }); // 200 px up
    fireEvent.pointerUp(handle(), { pointerId: 1 });
    expect(handle()).toHaveAttribute('aria-valuenow', '296');
    expect(body().style.height).toBe('min(296px, calc(100dvh - 16rem))');

    fireEvent.keyDown(handle(), { key: 'ArrowDown' });
    expect(handle()).toHaveAttribute('aria-valuenow', '272');

    fireEvent.doubleClick(handle());
    expect(body()).toHaveAttribute('data-maximized', 'true');
    expect(screen.getByTestId('drawer-maximize')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Restore bottom drawer size' }));
    expect(body()).not.toHaveAttribute('data-maximized');

    stop();
    await start('layout-drawer-resize'); // drawer size is a device pref (localStorage)
    expect(handle()).toHaveAttribute('aria-valuenow', '272');
  });
});

describe('persistence', () => {
  it('reopening the board restores docks, split, tab order and the selected tab', async () => {
    const stop = await start('layout-persist');
    fakeGeometry();
    fireEvent.click(screen.getByRole('button', { name: 'Hide right panel' }));
    await press('ArrowUp', ctrlAlt, document.body);
    await press('ArrowUp', ctrlAlt, document.body); // 60
    act(() => drawerTab('Findings').focus());
    for (let i = 0; i < 6; i++) await press('ArrowLeft', { ctrlKey: true, shiftKey: true });
    fireEvent.click(drawerTab('Tests'));
    expect(tabNames()[0]).toBe('Findings');
    await saved();
    stop();
    localStorage.clear(); // layout lives in the board, not in the device prefs

    await start('layout-persist');
    expect(dock('right')).toHaveAttribute('data-open', 'false');
    expect(dock('left')).toHaveAttribute('data-open', 'true');
    expect(percent()).toBe(60);
    expect(tabNames()[0]).toBe('Findings');
    expect(drawerTab('Tests')).toHaveAttribute('aria-selected', 'true');
  }, 30_000);

  it('another board keeps its own layout', async () => {
    await start('layout-per-board');
    fireEvent.click(screen.getByRole('button', { name: 'Hide left panel' }));
    await press('ArrowUp', ctrlAlt, document.body);
    expect(percent()).toBe(55);
    fireEvent.click(screen.getByRole('button', { name: /new code board/i }));
    await waitFor(() => expect(percent()).toBe(50));
    expect(dock('left')).toHaveAttribute('data-open', 'true');
  });
});
