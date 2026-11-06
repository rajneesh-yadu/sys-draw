import { describe, expect, it, vi } from 'vitest';
import { fixtures, type Trace } from '@/core';
import {
  createRunnerClient,
  createRunnerMonitor,
  diagnosticSummary,
  isRunnerError,
  recordTrace,
  RecordingError,
  splitTestFiles,
  toEditorDiagnostics,
  traceJson,
  type MonitorTimer,
} from './index';

const HEALTH = {
  name: 'javalab-runner',
  version: '0.1.0',
  jdk: '21.0.5',
  ready: true,
  javaVersions: [17, 21],
  limits: { timeoutMs: 10000, maxSteps: 50000, maxOutputBytes: 1048576, heapMb: 256 },
  endpoints: ['/health'],
};
const TRACE = fixtures.counterTrace as Trace;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function fakeFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; body: unknown }[] = [];
  const f = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (init.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    return handler(url, init);
  });
  return { fetch: f as unknown as typeof fetch, calls };
}

describe('runner client', () => {
  it('posts JSON to the runner and validates the answer', async () => {
    const { fetch, calls } = fakeFetch((url) =>
      url.endsWith('/health')
        ? json(HEALTH)
        : json({ ok: true, diagnostics: [], classes: ['demo.Main'], mainClasses: ['demo.Main'] }),
    );
    const c = createRunnerClient({ fetch, baseUrl: 'http://127.0.0.1:7071/' });
    expect((await c.health()).jdk).toBe('21.0.5');
    const files = [{ path: 'demo/Main.java', content: 'package demo;' }];
    expect((await c.compile({ files, javaVersion: 21 })).mainClasses).toEqual(['demo.Main']);
    expect(calls[1]).toEqual({
      url: 'http://127.0.0.1:7071/compile',
      body: { files, javaVersion: 21 },
    });
  });

  it('validates traces with the app TraceSchema', async () => {
    const good = createRunnerClient({ fetch: fakeFetch(() => json(TRACE)).fetch });
    expect((await good.trace({ files: TRACE.files })).steps.length).toBe(TRACE.steps.length);
    const bad = createRunnerClient({
      fetch: fakeFetch(() => json({ ...TRACE, outcome: 'exploded' })).fetch,
    });
    await expect(bad.trace({ files: TRACE.files })).rejects.toMatchObject({
      kind: 'invalid-response',
      message: expect.stringMatching(/same version/),
    });
  });

  it('reports an unreachable runner as offline with the start command', async () => {
    const c = createRunnerClient({
      fetch: (async () => {
        throw new TypeError('fetch failed');
      }) as unknown as typeof fetch,
    });
    const e = await c.compile({ files: [] }).catch((x: unknown) => x);
    expect(isRunnerError(e, 'offline')).toBe(true);
    expect((e as Error).message).toMatch(/pnpm runner/);
  });

  it("passes the runner's own error message for refused requests", async () => {
    const c = createRunnerClient({
      fetch: fakeFetch(() => json({ error: 'files: path must be lower-case' }, 400)).fetch,
    });
    await expect(c.compile({ files: [] })).rejects.toMatchObject({
      kind: 'http',
      status: 400,
      message: 'Runner /compile: files: path must be lower-case',
    });
  });

  it('reports a cancelled request as aborted', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const c = createRunnerClient({ fetch: fakeFetch(() => json(TRACE)).fetch });
    await expect(c.trace({ files: [] }, ctrl.signal)).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('a health check that never answers counts as offline', async () => {
    const hang = ((_: unknown, init: RequestInit) =>
      new Promise((_r, reject) =>
        init.signal?.addEventListener('abort', () => reject(new DOMException('t', 'AbortError'))),
      )) as unknown as typeof fetch;
    const c = createRunnerClient({ fetch: hang, healthTimeoutMs: 10 });
    await expect(c.health()).rejects.toMatchObject({ kind: 'offline' });
  });

  it('test results keep their method, and an attached trace is validated', async () => {
    const res = {
      outcome: 'ok',
      diagnostics: [],
      results: [
        {
          name: 'LotTest.parks()',
          status: 'fail',
          message: 'expected 1',
          hidden: false,
          durationMs: 3,
          className: 'demo.LotTest',
          methodName: 'parks',
        },
      ],
      stdout: '',
      stderr: '',
      trace: TRACE,
    };
    const c = createRunnerClient({ fetch: fakeFetch(() => json(res)).fetch });
    const r = await c.test({ files: [], tests: { visible: [], hidden: [] } });
    expect(r.results[0]).toMatchObject({ className: 'demo.LotTest', methodName: 'parks' });
    expect(r.trace?.steps.length).toBe(TRACE.steps.length);
  });
});

describe('compiler diagnostics', () => {
  it('become editor diagnostics with inclusive ranges; file-less ones stay text', () => {
    const r = toEditorDiagnostics([
      {
        file: 'demo/Main.java',
        line: 4,
        column: 13,
        endLine: 4,
        endColumn: 19,
        severity: 'error',
        message: 'incompatible types',
        code: 'compiler.err.prob.found.req',
      },
      { file: 'demo/Main.java', line: 2, column: 5, severity: 'warning', message: 'raw type' },
      { severity: 'error', message: 'no source files' },
    ]);
    expect(r.diagnostics).toEqual([
      {
        file: 'demo/Main.java',
        range: { startLine: 4, startColumn: 13, endLine: 4, endColumn: 18 },
        severity: 'error',
        message: 'incompatible types',
        source: 'compiler',
      },
      {
        file: 'demo/Main.java',
        range: { startLine: 2, startColumn: 5, endLine: 2, endColumn: 5 },
        severity: 'warning',
        message: 'raw type',
        source: 'compiler',
      },
    ]);
    expect(r.global).toEqual(['no source files']);
    expect(diagnosticSummary(r.diagnostics)).toBe('1 error, 1 warning');
  });
});

describe('runner monitor', () => {
  function timer() {
    let now = 0;
    const queue: { at: number; fn: () => void; id: number }[] = [];
    let id = 0;
    const t: MonitorTimer & { advance(ms: number): Promise<void>; pending(): number[] } = {
      setTimeout: (fn, ms) => {
        queue.push({ at: now + ms, fn, id: ++id });
        return id;
      },
      clearTimeout: (h) => {
        const i = queue.findIndex((q) => q.id === h);
        if (i >= 0) queue.splice(i, 1);
      },
      now: () => now,
      async advance(ms) {
        now += ms;
        for (const q of queue.filter((x) => x.at <= now)) {
          queue.splice(queue.indexOf(q), 1);
          q.fn();
        }
        await new Promise((r) => setTimeout(r, 0));
      },
      pending: () => queue.map((q) => q.at - now),
    };
    return t;
  }

  it('goes online when /health answers, offline when it fails, and polls faster offline', async () => {
    let up = false;
    const health = vi.fn(async () => {
      if (!up) throw new Error('refused');
      return HEALTH;
    });
    const t = timer();
    const m = createRunnerMonitor(
      { health },
      { timer: t, onlineIntervalMs: 10_000, offlineIntervalMs: 3_000 },
    );
    const seen: string[] = [];
    m.subscribe((s) => seen.push(s.state));
    expect(m.getStatus().state).toBe('checking');
    m.start();
    await t.advance(0);
    expect(m.getStatus()).toMatchObject({ state: 'offline', error: 'refused' });
    expect(t.pending()).toEqual([3000]);
    up = true;
    await t.advance(3000);
    expect(m.getStatus()).toMatchObject({ state: 'online', health: { version: '0.1.0' } });
    expect(t.pending()).toEqual([10_000]);
    m.reportOffline('connection reset');
    expect(m.getStatus().state).toBe('offline');
    expect(t.pending()).toEqual([3000]);
    m.stop();
    expect(t.pending()).toEqual([]);
    expect(seen).toEqual(['offline', 'online', 'offline']);
  });

  it('shares one in-flight check', async () => {
    const health = vi.fn(async () => HEALTH);
    const m = createRunnerMonitor({ health }, { timer: timer() });
    const [a, b] = await Promise.all([m.check(), m.check()]);
    expect(a).toBe(b);
    expect(health).toHaveBeenCalledTimes(1);
  });
});

describe('board files', () => {
  it('separates JUnit test files from code', () => {
    const files = [
      { path: 'lot/Lot.java', content: 'package lot;' },
      { path: 'lot/LotTest.java', content: 'import org.junit.jupiter.api.Test;' },
      { path: 'lot/Contest.java', content: 'class Contest {}' },
      { path: 'lot/SpeedTest.java', content: 'class SpeedTest {} // not JUnit' },
    ];
    const { code, tests } = splitTestFiles(files);
    expect(tests.map((f) => f.path)).toEqual(['lot/LotTest.java']);
    expect(code.map((f) => f.path)).toEqual([
      'lot/Lot.java',
      'lot/Contest.java',
      'lot/SpeedTest.java',
    ]);
  });
});

describe('recording', () => {
  it('turns a runner trace into a recorded one', async () => {
    const trace = vi.fn(async () => ({ ...TRACE, source: 'runner' as const }));
    const t = await recordTrace({ trace }, TRACE.files, { mainClass: 'demo.Main' });
    expect(t.source).toBe('recorded');
    expect(trace).toHaveBeenCalledWith({ files: TRACE.files, mainClass: 'demo.Main' });
    expect(traceJson(t).endsWith('}\n')).toBe(true);
  });

  it('refuses code that does not compile', async () => {
    const trace = async () =>
      ({
        ...TRACE,
        steps: [],
        outcome: 'compile-error',
        stderr: 'Main.java:1:1: error: x',
      }) as Trace;
    await expect(recordTrace({ trace }, TRACE.files)).rejects.toBeInstanceOf(RecordingError);
  });
});
