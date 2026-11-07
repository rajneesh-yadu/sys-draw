import { describe, expect, it, vi } from 'vitest';
import { TraceSchema, type Lesson, type Trace } from '@/core';
import { registry } from '@/registry';
import { RunnerError } from '@/runner-client';
import { parseRecordArgs, registryRelative, runRecord, type RecordDeps } from './cli';

const REG = '/repo/apps/javalab/src/registry';

function deps(trace: (files: Trace['files']) => Trace | Promise<Trace>) {
  const written: Record<string, string> = {};
  const out: string[] = [];
  const err: string[] = [];
  const d: RecordDeps = {
    registryDir: REG,
    cwd: '/repo',
    writeFile: async (p, t) => {
      written[p] = t;
    },
    log: (l) => out.push(l),
    error: (l) => err.push(l),
    client: {
      health: async () => ({
        name: 'r',
        version: '0.1.0',
        jdk: '21',
        ready: true,
        javaVersions: [21],
      }),
      trace: vi.fn(async (req: { files: Trace['files'] }) => trace(req.files)),
    },
  };
  return { d, written, out, err };
}

/** Every registry item with a recorded trace (lessons, patterns, quizzes), and where it lives. */
const recorded = [
  ...registry
    .lessons()
    .map((l) => ({ id: l.id, path: `lessons/${l.track}/${l.id.split('.')[2]}` })),
  ...registry.patterns().map((p) => ({ id: p.id, path: `patterns/${p.id.split('.')[1]}` })),
  // the J21 question bank: every quiz with a trace of its own code
  ...registry
    .quizzes()
    .filter((q) => q.trace)
    .map((q) => ({ id: q.id, path: `quizzes/${q.id.split('.')[1]}` })),
];

/** Committed recordings by their files (loaded once: there are ~150 of them). */
let byFiles: Promise<Map<string, Trace>> | undefined;
const recordings = () =>
  (byFiles ??= Promise.all(recorded.map(({ id }) => registry.loadTrace(id))).then(
    (ts) => new Map(ts.map((t) => [JSON.stringify(t.files), t])),
  ));

/** The runner's answer for these files: the committed recording of the same code. */
async function fakeTrace(files: Trace['files']): Promise<Trace> {
  const t = (await recordings()).get(JSON.stringify(files));
  if (t) return { ...t, source: 'runner' };
  throw new Error('unexpected files');
}

describe('record CLI', () => {
  it('parses arguments', () => {
    expect(parseRecordArgs(['lessons', '--main', 'a.Main'])).toMatchObject({
      folders: ['lessons'],
      main: 'a.Main',
    });
    expect(parseRecordArgs([])).toBe('Name a folder or pass --all');
    expect(parseRecordArgs(['--bogus'])).toBe('Unknown option --bogus');
  });

  it('accepts folders from the repo root, the registry, or absolute', () => {
    const rel = (a: string) => registryRelative(a, '/repo', REG);
    expect(rel('apps/javalab/src/registry/lessons/core/pass-by-value/')).toBe(
      'lessons/core/pass-by-value',
    );
    expect(rel('patterns/strategy')).toBe('patterns/strategy');
    expect(rel(`${REG}/lessons`)).toBe('lessons');
    expect(rel('/elsewhere')).toBeNull();
  });

  it('records the trace of one folder as a recorded trace beside its entry', async () => {
    const { d, written, out } = deps(fakeTrace);
    expect(await runRecord(['apps/javalab/src/registry/lessons/core/pass-by-value'], d)).toBe(0);
    const path = `${REG}/lessons/core/pass-by-value/trace.json`;
    expect(Object.keys(written)).toEqual([path]);
    const t = TraceSchema.parse(JSON.parse(written[path]!));
    expect(t.source).toBe('recorded');
    expect(t.files).toEqual(
      (registry.require('lesson.core.pass-by-value', 'lesson') as Lesson).files,
    );
    expect(out.some((l) => l.startsWith('✓ lessons/core/pass-by-value/trace.json'))).toBe(true);
  });

  it(
    '--all records every trace; pattern traces run the example code',
    { timeout: 30_000 },
    async () => {
      const { d, written } = deps(fakeTrace);
      expect(await runRecord(['--all'], d)).toBe(0);
      expect(Object.keys(written).sort()).toEqual(
        recorded.map((r) => `${REG}/${r.path}/trace.json`).sort(),
      );
      expect(Object.keys(written)).toContain(`${REG}/lessons/core/pass-by-value/trace.json`);
      const t = JSON.parse(written[`${REG}/patterns/strategy/trace.json`]!) as Trace;
      expect(t.files.map((f) => f.path)).toContain('fees/Checkout.java');
    },
  );

  it('fails clearly when the runner is not running', async () => {
    const { d, err } = deps(fakeTrace);
    d.client!.health = async () => {
      throw new RunnerError(
        'offline',
        'The Java runner is not reachable. Start it with: pnpm runner',
      );
    };
    expect(await runRecord(['--all'], d)).toBe(1);
    expect(err[0]).toMatch(/pnpm runner/);
  });

  it('names unknown folders and keeps going past a failing item', async () => {
    const { d, err } = deps(fakeTrace);
    expect(await runRecord(['lld'], d)).toBe(1);
    expect(err[0]).toMatch(/No item with a trace under lld/);

    const bad = deps(async (files) => ({
      ...(await fakeTrace(files)),
      outcome: 'compile-error',
      steps: [],
    }));
    expect(await runRecord(['--all'], bad.d)).toBe(1);
    expect(bad.err).toHaveLength(recorded.length);
  });
});
