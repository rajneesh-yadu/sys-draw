/**
 * J21 keyboard shortcuts through the real shell (fake runner): ? opens the list, Ctrl+Enter runs
 * even from the editor, the player keys step a trace only when one is open, Alt+digit picks a
 * drawer tab, Ctrl+J hides the drawer, / focuses the palette search, and in Predict the digit
 * keys answer and N moves on.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDexieAdapter, createProgressStore, memoryProgressStorage } from '@repo/platform';
import { fixtures, STORAGE_SCOPE, type Trace } from '@/core';
import { predictItems } from '@/modes';
import { registry } from '@/registry';
import type { RunnerClient, RunnerMonitor, RunnerStatus } from '@/runner-client';
import { mount } from '../mount';
import { createModeServices } from '../workspace';

const online: RunnerStatus = {
  state: 'online',
  health: { name: 'r', version: '0.1.0', jdk: '21', ready: true, javaVersions: [17, 21] },
};
const monitor: RunnerMonitor = {
  getStatus: () => online,
  subscribe: () => () => {},
  start() {},
  stop() {},
  check: async () => online,
  reportOffline() {},
};

const client = (): RunnerClient => ({
  baseUrl: 'fake',
  health: vi.fn(),
  compile: vi.fn(async () => ({
    ok: true,
    diagnostics: [],
    classes: ['demo.Main'],
    mainClasses: ['demo.Main'],
  })),
  trace: vi.fn(async () => fixtures.counterTrace as Trace),
  test: vi.fn(),
  bytecode: vi.fn(),
});

const mounted: (() => void)[] = [];
afterEach(() => {
  for (const stop of mounted.splice(0)) stop();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

async function start(name: string, runner: RunnerClient) {
  window.history.replaceState(null, '', '/javalab');
  const el = document.createElement('div');
  document.body.append(el);
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, {
      adapter: createDexieAdapter(name, { scope: STORAGE_SCOPE }),
      delayMs: 5,
      runner: { client: runner, monitor },
      modes: createModeServices({
        progress: createProgressStore(memoryProgressStorage()),
        otherApps: () => [],
      }),
    });
  });
  await screen.findByRole('textbox', { name: /^Source of / });
  mounted.push(() => {
    act(() => unmount());
    el.remove();
  });
}

/** Linux/Windows keys (jsdom's navigator.platform is not a Mac). */
const press = async (
  k: string,
  init: KeyboardEventInit & { code?: string } = {},
  target?: Element,
) =>
  act(async () => {
    fireEvent.keyDown(target ?? document.activeElement ?? document.body, { key: k, ...init });
  });
const drawerTab = (name: string) =>
  within(screen.getByRole('tablist', { name: 'Views' })).getByRole('tab', { name });

describe('keyboard shortcuts (J21)', () => {
  it('help, run from the editor, player keys, drawer tabs and search', async () => {
    const runner = client();
    await start('shortcuts-shell', runner);

    await press('?', { shiftKey: true, code: 'Slash' });
    const help = within(screen.getByTestId('shortcuts-dialog'));
    expect(help.getByText('Step over')).toBeInTheDocument();
    expect(help.getByText('Ctrl+Enter')).toBeInTheDocument();
    // a dialog keeps the keys: nothing runs behind it
    await press('Enter', { ctrlKey: true });
    expect(runner.compile).not.toHaveBeenCalled();
    fireEvent.click(help.getByRole('button', { name: 'Close' }));

    // no trace yet: F8 is left alone
    const editor = screen.getByRole('textbox', { name: /^Source of / });
    const f8 = fireEvent.keyDown(editor, { key: 'F8' });
    expect(f8).toBe(true); // not prevented

    // Ctrl+Shift+Enter traces, even with the focus in the editor
    await press('Enter', { ctrlKey: true, shiftKey: true }, editor);
    await waitFor(() => expect(runner.trace).toHaveBeenCalledOnce());
    expect(await screen.findByTestId('player-position')).toHaveTextContent('Step 0 /');
    await press('F8');
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 1 /');
    await press('F7', { shiftKey: true });
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 0 /');

    await press('5', { altKey: true, code: 'Digit5' });
    expect(drawerTab('Console')).toHaveAttribute('aria-selected', 'true');
    await press('j', { ctrlKey: true, code: 'KeyJ' });
    expect(drawerTab('Console')).toHaveAttribute('aria-selected', 'false');
    await press('1', { altKey: true, code: 'Digit1' });
    expect(drawerTab('Memory')).toHaveAttribute('aria-selected', 'true');

    await press('Enter', { ctrlKey: true });
    await waitFor(() => expect(runner.trace).toHaveBeenCalledTimes(2));

    await press('/', { code: 'Slash' });
    expect(document.activeElement).toBe(
      within(screen.getByTestId('palette')).getByRole('searchbox', { name: 'Search' }),
    );
    // typing "/" or "n" in a field types them
    expect(fireEvent.keyDown(document.activeElement!, { key: 'n', code: 'KeyN' })).toBe(true);
  }, 30_000);

  it('Delete on an editor tab closes it (the × is mouse-only, outside the tablist)', async () => {
    await start('shortcuts-tabs', client());
    // a second file, so closing one tab leaves the other open
    fireEvent.click(screen.getByRole('button', { name: 'New file' }));
    const name = screen.getByRole('textbox', { name: 'New file name' });
    fireEvent.change(name, { target: { value: 'Extra' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    const tablist = screen.getByRole('tablist', { name: 'Open files' });
    await waitFor(() => expect(within(tablist).getAllByRole('tab')).toHaveLength(2));
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.length).toBeGreaterThan(0);
    expect(within(tablist).queryAllByRole('button')).toEqual([]);
    const closed = tabs[0]!.dataset.path!;
    await act(async () => {
      fireEvent.keyDown(tabs[0]!, { key: 'Delete' });
    });
    expect(within(tablist).getAllByRole('tab')).toHaveLength(1);
    expect(screen.queryByTitle(`${closed} (Delete closes the tab)`)).toBeNull();
  });

  it('Predict: number keys answer, N goes to the next question', async () => {
    await start('shortcuts-predict', client());
    const items = predictItems(registry);
    fireEvent.change(screen.getByTestId('mode-switcher'), { target: { value: 'predict' } });
    fireEvent.click(
      within(screen.getByTestId('mode-picker')).getByRole('button', { name: /Start practising/ }),
    );
    const panel = within(await screen.findByTestId('predict-panel'));
    const first = items[0]!.quiz;
    const n = first.options!.indexOf(first.answer) + 1;
    await press(String(n), { code: `Digit${n}` });
    expect(panel.getByTestId('predict-result')).toHaveTextContent('Right!');
    // a second number does nothing: one answer per question
    await press(String((n % first.options!.length) + 1), {
      code: `Digit${(n % first.options!.length) + 1}`,
    });
    expect(panel.getByTestId('predict-result')).toHaveTextContent('Right!');
    await press('n', { code: 'KeyN' });
    await waitFor(() =>
      expect(
        within(screen.getByTestId('predict-panel')).queryByTestId('predict-result'),
      ).toBeNull(),
    );
    expect(screen.getByText(items[1]!.quiz.prompt)).toBeInTheDocument();
  }, 30_000);
});
