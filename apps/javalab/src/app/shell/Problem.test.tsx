/**
 * J15 through the real shell, with a fake runner that passes every test it gets: open the
 * parking lot from the palette, answer, work the guided steps (actors, noun helper), run the
 * problem tests, start a follow-up, compare with the references, and find it all again after a
 * reload. problems.runner.test.ts covers the real runner.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { STORAGE_SCOPE } from '@/core';
import type { RunnerMonitor, RunnerStatus } from '@/runner-client';
import { passingClient } from '../testing/lld';
import { mount } from '../mount';

/** Unmounts left over by a failed test, so the next test starts clean. */
const mounted: (() => void)[] = [];

afterEach(() => {
  for (const stop of mounted.splice(0)) stop();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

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

async function start(name: string, client = passingClient()) {
  window.history.replaceState(null, '', '/javalab');
  const el = document.createElement('div');
  document.body.append(el);
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, {
      adapter: createDexieAdapter(name, { scope: STORAGE_SCOPE }),
      delayMs: 5,
      runner: { client, monitor },
    });
  });
  await screen.findByRole('textbox', { name: /^Source of / });
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    act(() => unmount());
    el.remove();
  };
  mounted.push(stop);
  return stop;
}

const panel = () => within(screen.getByTestId('problem-column'));
const stepEl = (id: string) =>
  screen.getAllByTestId('problem-step').find((s) => s.getAttribute('data-step') === id)!;
const openFromPalette = () => {
  const palette = within(screen.getByTestId('palette'));
  fireEvent.click(palette.getByRole('tab', { name: 'LLD' }));
  fireEvent.click(palette.getByRole('button', { name: /Design a parking lot/ }));
};
const openStep = (title: RegExp) => fireEvent.click(panel().getByRole('button', { name: title }));

describe('LLD problems in the shell (J15)', () => {
  it('palette → start screen → guided steps → tests → follow-up → compare → reload', async () => {
    const client = passingClient();
    let stop = await start('lld-shell', client);

    // Palette: LLD section, open the parking lot
    openFromPalette();
    const dialog = within(screen.getByTestId('problem-start-dialog'));
    expect(dialog.getAllByTestId('clarifying-question')).toHaveLength(9);
    expect(dialog.getByTestId('problem-requirements')).toHaveTextContent(
      'two vehicles never get the same spot',
    );
    // changing an answer says the tests still check the default
    fireEvent.change(dialog.getByDisplayValue('Bike, car and truck'), {
      target: { value: 'Cars only' },
    });
    expect(
      dialog.getByText(/Not the default: the hidden tests still check “Bike, car and truck”/),
    ).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm answers and start' }));

    // A problem board in Guided LLD with the guide on the right
    expect(screen.queryByTestId('problem-start-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('problem-column')).toBeInTheDocument();
    expect(screen.queryByTestId('inspector')).not.toBeInTheDocument();
    expect(stepEl('clarify')).toHaveAttribute('data-done', 'true');
    expect(screen.getByLabelText('parking/ParkingLot.java')).toBeInTheDocument();

    // Step 2: actors and use cases from the suggestions
    openStep(/2\. Actors and use cases/);
    fireEvent.click(panel().getByRole('button', { name: '+ Driver' }));
    fireEvent.click(panel().getByRole('button', { name: '+ Park a vehicle and get a ticket' }));
    fireEvent.click(panel().getByRole('button', { name: '+ Unpark with the ticket and pay' }));
    const custom = panel().getByRole('textbox', { name: 'New use case' });
    fireEvent.change(custom, { target: { value: 'Show free spots' } });
    fireEvent.submit(custom.closest('form')!);
    expect(stepEl('actors')).toHaveAttribute('data-done', 'true');

    // Step 3: the noun helper creates classes
    openStep(/3\. Find the entities/);
    expect(panel().getByTestId('step-check')).toHaveTextContent('Missing: Floor, ParkingSpot');
    const chips = within(panel().getByTestId('noun-chips'));
    fireEvent.click(chips.getByRole('button', { name: '+ Floor' }));
    fireEvent.click(chips.getByRole('button', { name: '+ ParkingSpot' }));
    expect(chips.getByRole('button', { name: '✓ Floor' })).toBeDisabled();
    expect(stepEl('entities')).toHaveAttribute('data-done', 'true');
    expect(screen.getByLabelText('parking/Floor.java')).toBeInTheDocument();

    // hints are revealed one at a time
    fireEvent.click(panel().getByRole('button', { name: 'Hint (2 left)' }));
    expect(panel().getAllByTestId('step-hint')).toHaveLength(1);

    // Run problem tests: visible + hidden through the (fake) runner, Tests tab opens
    await act(async () =>
      fireEvent.click(panel().getByRole('button', { name: 'Run problem tests' })),
    );
    expect(client.requests[0]!.tests.hidden).toHaveLength(2);
    expect(screen.getByRole('tab', { name: 'Tests' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('tests-summary')).toHaveTextContent(
      '21/21 passed (including hidden tests)',
    );
    const rubric = within(panel().getByTestId('rubric'));
    const item = (id: string) =>
      rubric.getAllByTestId('rubric-item').find((i) => i.getAttribute('data-id') === id)!;
    expect(item('functional')).toHaveAttribute('data-status', 'pass');
    expect(item('new-vehicle-type')).toHaveAttribute('data-status', 'pending');

    // Step 9: the first follow-up adds its tests and a snapshot
    openStep(/9\. Extend/);
    fireEvent.click(panel().getByRole('button', { name: 'Start follow-up: Add a van' }));
    expect(panel().getByTestId('follow-up')).toHaveTextContent('a Van');
    expect(screen.getByLabelText('parking/VanFollowUpTest.java')).toBeInTheDocument();
    expect(
      panel().getByRole('button', { name: 'Start follow-up: Monthly passes' }),
    ).toBeInTheDocument();

    // Reference comparison
    fireEvent.click(panel().getByRole('button', { name: 'Compare with the reference solutions' }));
    const compare = within(screen.getByTestId('reference-compare'));
    expect(compare.getByTestId('reference-notes')).toHaveTextContent('synchronized on the lot');
    expect(compare.getByRole('combobox', { name: 'Stage' })).toHaveDisplayValue(
      'After: Add a van (where you are)',
    );
    expect(compare.getByTestId('stage-notes')).toHaveTextContent('changed: parking/RateCard.java');
    fireEvent.click(compare.getByRole('tab', { name: /Atomic spot claim/ }));
    expect(compare.getByTestId('reference-notes')).toHaveTextContent('compareAndSet');
    fireEvent.click(compare.getByRole('button', { name: 'Close' }));

    // Everything is saved with the board
    await waitFor(() =>
      expect(screen.getByTestId('save-status')).toHaveAttribute('data-state', 'saved'),
    );
    stop();
    stop = await start('lld-shell');
    expect(screen.getByTestId('problem-column')).toBeInTheDocument();
    expect(stepEl('actors')).toHaveAttribute('data-done', 'true');
    expect(stepEl('entities')).toHaveAttribute('data-done', 'true');
    expect(panel().getByTestId('follow-up')).toHaveTextContent('Add a van');
    stop();
  }, 30_000);

  it('continuing a started problem from the palette reuses its board', async () => {
    const stop = await start('lld-continue');
    openFromPalette();
    fireEvent.click(screen.getByRole('button', { name: 'Skip questions' }));
    expect(stepEl('clarify')).toHaveAttribute('data-done', 'false');
    const boards = within(screen.getByRole('tablist', { name: 'Boards' })).getAllByRole('tab', {
      name: /Design a parking lot/,
    });
    // back to the first board, then continue from the palette
    const palette = within(screen.getByTestId('palette'));
    fireEvent.click(palette.getByRole('tab', { name: 'Sandbox' }));
    fireEvent.click(palette.getByRole('button', { name: 'New sandbox board' }));
    expect(screen.queryByTestId('problem-column')).not.toBeInTheDocument();
    openFromPalette();
    fireEvent.click(screen.getByRole('button', { name: 'continue “Design a parking lot”' }));
    expect(screen.getByTestId('problem-column')).toBeInTheDocument();
    expect(
      within(screen.getByRole('tablist', { name: 'Boards' })).getAllByRole('tab', {
        name: /Design a parking lot/,
      }),
    ).toHaveLength(boards.length);
    stop();
  }, 15_000);
});
