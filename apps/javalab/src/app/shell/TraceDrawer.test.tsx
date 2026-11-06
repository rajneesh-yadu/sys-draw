/**
 * J08 through the real shell: open the sample trace, step it, and see the editor line, the memory
 * view, the console and the object diagram follow the same step.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { STORAGE_SCOPE } from '@/core';
import { mount } from '../mount';

afterEach(() => {
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

async function start() {
  window.history.replaceState(null, '', '/javalab');
  const el = document.createElement('div');
  document.body.append(el);
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, {
      adapter: createDexieAdapter('trace-drawer', { scope: STORAGE_SCOPE }),
      delayMs: 5,
    });
  });
  // The editor is a lazy chunk: wait for it instead of relying on mount's timing.
  await screen.findByRole('textbox', { name: /^Source of / });
  return () => {
    act(() => unmount());
    el.remove();
  };
}

const drawerTab = (name: string) =>
  within(screen.getByRole('tablist', { name: 'Views' })).getByRole('tab', { name });
const currentLine = (path: string) =>
  (
    JSON.parse(
      screen.getByRole('textbox', { name: `Source of ${path}` }).getAttribute('data-decorations')!,
    ) as { line: number; kind: string }[]
  ).find((d) => d.kind === 'current-line')?.line;

describe('trace player in the shell (J08)', () => {
  it('opens the sample trace and keeps code, memory, console and objects on one step', async () => {
    const stop = await start();
    fireEvent.click(drawerTab('Memory'));
    expect(screen.queryByTestId('player-bar')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open sample trace' }));

    expect(screen.getByTestId('board-tabs').textContent).toContain('Counter (sample trace)');
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 0 / 39');
    expect(currentLine('demo/Main.java')).toBe(5);

    const into = screen.getByRole('button', { name: 'Step into' });
    fireEvent.click(into);
    fireEvent.click(into);
    // inside the constructor: the editor follows into Counter.java
    expect(currentLine('demo/Counter.java')).toBe(10);
    for (let k = 0; k < 8; k++) fireEvent.click(into);
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 10 / 39');
    expect(currentLine('demo/Main.java')).toBe(8);
    const arrows = screen.getByTestId('memory-arrows');
    expect(arrows.querySelectorAll('path[data-to="@2"]')).toHaveLength(2);
    expect(screen.getByTestId('memory-view').querySelector('[data-heap-id="@4"]')).toHaveAttribute(
      'data-collectable',
      'true',
    );

    // object diagram follows the same step
    fireEvent.click(
      within(screen.getByRole('tablist', { name: 'Diagram' })).getByRole('tab', {
        name: 'Objects',
      }),
    );
    expect(screen.getByText('a, b : Counter')).toBeInTheDocument();
    expect(screen.getByTestId('object-box-@4')).toHaveAttribute('data-collectable', 'true');

    // no breakpoints: continue runs to the end; the console has all output
    fireEvent.click(screen.getByRole('button', { name: 'Continue to next breakpoint' }));
    fireEvent.click(drawerTab('Console'));
    expect(screen.getByTestId('console-stdout').textContent).toBe('clicks=5\ncreated 2\n');
    expect(screen.getByTestId('console-outcome')).toHaveTextContent('Program finished');

    // editing the code marks the trace as stale
    expect(screen.queryByRole('status')).toBeNull();
    const main = screen.getByRole('textbox', { name: 'Source of demo/Main.java' });
    fireEvent.change(main, {
      target: { value: `${(main as HTMLTextAreaElement).value}// edit\n` },
    });
    expect(screen.getByRole('status')).toHaveTextContent('The code changed since this trace');

    fireEvent.click(screen.getByRole('button', { name: 'Close trace' }));
    expect(screen.queryByTestId('player-bar')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open sample trace' })).toBeInTheDocument();
    stop();
  });
});

describe('sequence tab in the shell (J11)', () => {
  it('draws the sample trace and clicking an arrow moves the player and the editor', async () => {
    const stop = await start();
    fireEvent.click(drawerTab('Sequence'));
    expect(screen.getByText(/No trace on this board yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open sample trace' }));
    expect(screen.getByRole('tab', { name: 'Sequence', selected: true })).toBeInTheDocument();
    const view = screen.getByTestId('sequence-view');
    const msgs = within(view).getAllByTestId('sequence-message');
    expect(msgs.length).toBeGreaterThan(0);
    const inc = msgs.find((m) => m.getAttribute('aria-label')?.startsWith('call increment()'))!;
    fireEvent.click(inc);
    const step = Number(inc.getAttribute('data-step'));
    expect(screen.getByTestId('player-position')).toHaveTextContent(`Step ${step} / 39`);
    expect(currentLine('demo/Counter.java')).toBeGreaterThan(0);
    expect(inc).toHaveAttribute('data-current', 'true');
    stop();
  });
});

describe('threads tab in the shell (J13)', () => {
  it('opens the deadlock example, jumps to the cycle and shows it in red', async () => {
    const stop = await start();
    fireEvent.click(drawerTab('Threads'));
    const examples = screen.getByTestId('thread-examples');
    fireEvent.click(
      within(examples).getByRole('button', { name: 'Deadlock: two locks, opposite order' }),
    );
    const view = await screen.findByTestId('threads-view');
    expect(screen.getByTestId('board-tabs').textContent).toContain(
      'Deadlock: two locks, opposite order',
    );
    expect(
      screen.getByRole('textbox', { name: 'Source of demo/Deadlock.java' }),
    ).toBeInTheDocument();
    expect(within(view).queryByTestId('deadlock-banner')).toBeNull();
    fireEvent.click(within(view).getByRole('button', { name: 'Jump there' }));
    expect(
      within(screen.getByTestId('threads-view')).getByTestId('deadlock-banner'),
    ).toHaveTextContent('transfer-A-to-B waits for Deadlock.accountB, held by transfer-B-to-A');
    // the memory tab shows the same step: the thread columns name their locks
    fireEvent.click(drawerTab('Memory'));
    expect(screen.getByTestId('memory-view')).toHaveTextContent('blocked on Deadlock.accountB');
    stop();
  });
});
