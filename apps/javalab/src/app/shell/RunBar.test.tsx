/**
 * J10 through the real shell, with a fake runner: the status dot, Run / Trace / Test, compile
 * errors as editor markers, and J-F8 — with the runner offline, "Run" says how to start it while
 * recorded traces still play. RunnerE2E.test.tsx does the same against a real runner.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { fixtures, STORAGE_SCOPE, type Trace } from '@/core';
import {
  RunnerError,
  type RunnerClient,
  type RunnerMonitor,
  type RunnerStatus,
} from '@/runner-client';
import { mount } from '../mount';

afterEach(() => {
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

function fakeMonitor(
  initial: RunnerStatus['state'],
): RunnerMonitor & { set(s: RunnerStatus['state']): void } {
  let status: RunnerStatus = { state: initial };
  const listeners = new Set<(s: RunnerStatus) => void>();
  const set = (state: RunnerStatus['state']) => {
    status =
      state === 'online'
        ? {
            state,
            health: {
              name: 'r',
              version: '0.1.0',
              jdk: '21.0.5',
              ready: true,
              javaVersions: [17, 21],
            },
          }
        : { state };
    listeners.forEach((l) => l(status));
  };
  return {
    getStatus: () => status,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    start() {},
    stop() {},
    check: async () => status,
    reportOffline: () => set('offline'),
    set: (s) => act(() => set(s)),
  };
}

const OUTPUT_TRACE: Trace = fixtures.counterTrace as Trace;

function fakeClient(overrides: Partial<RunnerClient> = {}): RunnerClient {
  return {
    baseUrl: 'fake',
    health: vi.fn(),
    compile: vi.fn(async () => ({
      ok: true,
      diagnostics: [],
      classes: ['demo.Main'],
      mainClasses: ['demo.Main'],
    })),
    trace: vi.fn(async () => OUTPUT_TRACE),
    test: vi.fn(),
    bytecode: vi.fn(),
    ...overrides,
  };
}

async function start(name: string, client: RunnerClient, monitor: RunnerMonitor) {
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
  return () => {
    act(() => unmount());
    el.remove();
  };
}

const button = (name: string) =>
  within(screen.getByTestId('run-bar')).getByRole('button', { name });
const drawerTab = (name: string) =>
  within(screen.getByRole('tablist', { name: 'Views' })).getByRole('tab', { name });

describe('run bar (J10)', () => {
  it('J-F8: offline, Run explains how to start the runner and recorded traces still play', async () => {
    const monitor = fakeMonitor('offline');
    const client = fakeClient();
    const stop = await start('run-offline', client, monitor);
    expect(screen.getByTestId('runner-status')).toHaveAttribute('data-state', 'offline');
    expect(screen.getByTestId('runner-status').title).toMatch(/pnpm runner/);

    await act(async () => fireEvent.click(button('▶ Run')));
    const status = screen.getByTestId('run-status');
    expect(status).toHaveAttribute('data-phase', 'offline');
    expect(status).toHaveTextContent('Runner offline — start it with pnpm runner');
    expect(status).toHaveTextContent('Lessons and recorded traces still work');
    expect(client.compile).not.toHaveBeenCalled();

    // A recorded trace plays without the runner.
    fireEvent.click(drawerTab('Memory'));
    fireEvent.click(screen.getByRole('button', { name: 'Open sample trace' }));
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 0 /');

    // Starting the runner turns the dot green.
    monitor.set('online');
    expect(screen.getByTestId('runner-status')).toHaveAttribute('data-state', 'online');
    stop();
  });

  it('Run shows the program output in the Console; Trace opens Memory on step 0', async () => {
    const client = fakeClient();
    const stop = await start('run-online', client, fakeMonitor('online'));
    await act(async () => fireEvent.click(button('▶ Run')));
    expect(screen.getByTestId('run-status')).toHaveAttribute('data-phase', 'done');
    expect(drawerTab('Console')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('player-bar')).toBeInTheDocument();

    await act(async () => fireEvent.click(button('Trace')));
    expect(drawerTab('Memory')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 0 /');
    stop();
  });

  it('compile errors become editor markers and clear when the code changes', async () => {
    const client = fakeClient({
      compile: vi.fn(async () => ({
        ok: false,
        diagnostics: [
          {
            file: 'Main.java',
            line: 1,
            column: 1,
            endLine: 1,
            endColumn: 7,
            severity: 'error' as const,
            message: 'class, interface expected',
          },
        ],
        classes: [],
        mainClasses: [],
      })),
    });
    const stop = await start('run-compile', client, fakeMonitor('online'));
    await act(async () => fireEvent.click(button('▶ Run')));
    expect(screen.getByTestId('run-status')).toHaveTextContent('Did not compile: 1 error');
    const ta = screen.getByRole('textbox', { name: 'Source of Main.java' });
    expect(JSON.parse(ta.dataset.markers!)).toContainEqual(
      expect.objectContaining({
        message: 'class, interface expected',
        source: 'compiler',
        startLineNumber: 1,
        endColumn: 7,
      }),
    );
    expect(client.trace).not.toHaveBeenCalled();
    fireEvent.change(ta, { target: { value: `${(ta as HTMLTextAreaElement).value}\n` } });
    const after = screen.getByRole('textbox', { name: 'Source of Main.java' });
    expect(
      JSON.parse(after.dataset.markers!).filter((m: { source: string }) => m.source === 'compiler'),
    ).toEqual([]);
    stop();
  });

  it('Cancel stops waiting for a long run', async () => {
    const client = fakeClient({
      trace: vi.fn(
        (_r, signal?: AbortSignal) =>
          new Promise<Trace>((_res, reject) =>
            signal?.addEventListener('abort', () =>
              reject(new RunnerError('aborted', 'Cancelled')),
            ),
          ),
      ),
    });
    const stop = await start('run-cancel', client, fakeMonitor('online'));
    await act(async () => fireEvent.click(button('Trace')));
    expect(screen.getByTestId('run-status')).toHaveAttribute('data-phase', 'running');
    expect(button('Trace')).toBeDisabled();
    await act(async () => fireEvent.click(button('Cancel')));
    expect(screen.getByTestId('run-status')).toHaveAttribute('data-phase', 'cancelled');
    expect(button('Trace')).toBeEnabled();
    stop();
  });

  it('Test runs JUnit files and lists the results in the Tests tab', async () => {
    const client = fakeClient({
      test: vi.fn(async () => ({
        outcome: 'ok' as const,
        diagnostics: [],
        results: [
          {
            name: 'CalcTest.adds()',
            status: 'pass' as const,
            hidden: false,
            durationMs: 3,
            className: 'CalcTest',
            methodName: 'adds',
          },
          {
            name: 'CalcTest.subs()',
            status: 'fail' as const,
            message: 'expected: <1> but was: <2>',
            hidden: false,
            durationMs: 2,
            className: 'CalcTest',
            methodName: 'subs',
          },
        ],
        stdout: '',
        stderr: '',
      })),
    });
    const stop = await start('run-test', client, fakeMonitor('online'));
    expect(button('Test')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'New file' }));
    const input = screen.getByRole('textbox', { name: 'New file name' });
    fireEvent.change(input, { target: { value: 'CalcTest' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const ta = await screen.findByRole('textbox', { name: 'Source of CalcTest.java' });
    fireEvent.change(ta, {
      target: {
        value: 'import org.junit.jupiter.api.Test;\nclass CalcTest {\n  @Test void adds() {}\n}\n',
      },
    });
    expect(button('Test')).toBeEnabled();

    await act(async () => fireEvent.click(button('Test')));
    expect(screen.getByTestId('run-status')).toHaveTextContent('1/2 tests passed');
    expect(drawerTab('Tests')).toHaveAttribute('aria-selected', 'true');
    const rows = screen.getAllByTestId('test-row');
    expect(rows.map((r) => r.dataset.status)).toEqual(['pass', 'fail']);
    expect(rows[1]).toHaveTextContent('expected: <1> but was: <2>');
    expect(screen.getByTestId('tests-summary')).toHaveTextContent('1/2 passed');

    // Trace the failing test.
    vi.mocked(client.test).mockResolvedValueOnce({
      outcome: 'ok',
      diagnostics: [],
      results: [],
      stdout: '',
      stderr: '',
      trace: OUTPUT_TRACE,
    });
    await act(async () => fireEvent.click(within(rows[1]!).getByRole('button', { name: 'Trace' })));
    expect(client.test).toHaveBeenLastCalledWith(
      expect.objectContaining({ traceTest: 'CalcTest#subs' }),
      expect.any(AbortSignal),
    );
    expect(drawerTab('Memory')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('player-bar')).toBeInTheDocument();
    stop();
  });
});
