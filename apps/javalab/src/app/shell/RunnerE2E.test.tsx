/**
 * End to end against a real runner (skipped unless JAVALAB_RUNNER_URL is set):
 *   JAVALAB_RUNNER_URL=http://127.0.0.1:7071 pnpm --filter @repo/javalab test RunnerE2E
 * A Sandbox program is compiled, traced and replayed through the real shell, and a compile error
 * comes back as an editor marker.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { STORAGE_SCOPE } from '@/core';
import { createRunnerClient, createRunnerMonitor } from '@/runner-client';
import { mount } from '../mount';

const URL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .JAVALAB_RUNNER_URL;

afterEach(() => {
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

const PROGRAM = `public class Main {
    static int twice(int x) {
        return x * 2;
    }

    public static void main(String[] args) {
        int[] xs = new int[] {1, 2, 3};
        StringBuilder sb = new StringBuilder();
        for (int x : xs) sb.append(twice(x)).append(' ');
        System.out.println(sb.toString().trim());
    }
}
`;

describe.runIf(URL)('Sandbox program on a real runner (J10)', () => {
  it('traces end to end: Run prints, Trace replays with memory and console', async () => {
    const client = createRunnerClient({ baseUrl: URL! });
    const monitor = createRunnerMonitor(client);
    window.history.replaceState(null, '', '/javalab');
    const el = document.createElement('div');
    document.body.append(el);
    let unmount!: () => void;
    await act(async () => {
      unmount = await mount(el, {
        adapter: createDexieAdapter('runner-e2e', { scope: STORAGE_SCOPE }),
        delayMs: 5,
        runner: { client, monitor },
      });
    });
    await waitFor(() =>
      expect(screen.getByTestId('runner-status')).toHaveAttribute('data-state', 'online'),
    );
    const bar = within(screen.getByTestId('run-bar'));
    const status = () => screen.getByTestId('run-status');
    const ta = await screen.findByRole('textbox', { name: 'Source of Main.java' });

    // Compile error → marker on the right line.
    fireEvent.change(ta, { target: { value: PROGRAM.replace('return x * 2;', 'return y * 2;') } });
    fireEvent.click(bar.getByRole('button', { name: '▶ Run' }));
    await waitFor(() => expect(status()).toHaveAttribute('data-phase', 'compile-error'), {
      timeout: 20_000,
    });
    const markers = JSON.parse(
      screen.getByRole('textbox', { name: 'Source of Main.java' }).dataset.markers!,
    ) as { message: string; startLineNumber: number; source: string }[];
    expect(markers).toContainEqual(
      expect.objectContaining({
        startLineNumber: 3,
        source: 'compiler',
        message: expect.stringMatching(/cannot find symbol/),
      }),
    );

    // Fixed: Run shows the output in the console.
    fireEvent.change(screen.getByRole('textbox', { name: 'Source of Main.java' }), {
      target: { value: PROGRAM },
    });
    fireEvent.click(bar.getByRole('button', { name: '▶ Run' }));
    await waitFor(() => expect(status()).toHaveAttribute('data-phase', 'done'), {
      timeout: 30_000,
    });
    const timeline = screen.getByRole('slider', { name: 'Timeline' }) as HTMLInputElement;
    act(() => fireEvent.change(timeline, { target: { value: timeline.max } }));
    expect(screen.getByTestId('console-stdout')).toHaveTextContent('2 4 6');
    expect(screen.getByTestId('console-outcome')).toHaveTextContent('Program finished');

    // Trace: Memory tab, step into twice() and see its frame.
    fireEvent.click(bar.getByRole('button', { name: 'Trace' }));
    await waitFor(() => expect(status()).toHaveAttribute('data-phase', 'done'), {
      timeout: 30_000,
    });
    expect(status().textContent).toMatch(/^Traced \d+ steps/);
    expect(
      within(screen.getByRole('tablist', { name: 'Views' })).getByRole('tab', { name: 'Memory' }),
    ).toHaveAttribute('aria-selected', 'true');
    for (
      let i = 0;
      i < 40 && !screen.getByTestId('memory-view').textContent?.includes('twice');
      i++
    ) {
      act(() => fireEvent.click(screen.getByRole('button', { name: 'Step into' })));
    }
    expect(screen.getByTestId('memory-view')).toHaveTextContent('twice');

    act(() => unmount());
    el.remove();
  }, 90_000);
});
