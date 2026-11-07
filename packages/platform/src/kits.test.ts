/** Unit tests for the generic kits; each app's suites also run them through its own bindings. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  CommandError,
  createModeRegistryOf,
  createProgressStore,
  memoryProgressStorage,
  progressSummary,
  SUBJECT_KINDS,
  createRegistryKit,
  createWorkspaceKit,
  defineMode,
  executeCommand,
  filterProblems,
  MigrationError,
  problemFacets,
  redoStep,
  RegistryEntryError,
  RegistryLoadError,
  runMigrations,
  undoStep,
  withDefaultBoardKind,
  WorkspaceError,
  type BaseBoard,
  type HistoryEntry,
} from './index';

describe('registry kit', () => {
  const kit = createRegistryKit({
    widget: z.object({ id: z.string(), size: z.number().positive() }),
    gadget: z.object({ id: z.string() }),
  });

  it('defines frozen entries and rejects invalid ones readably', () => {
    const w = kit.define('widget', { id: 'w.one', size: 2 });
    expect(Object.isFrozen(w)).toBe(true);
    expect(kit.kindOf(w)).toBe('widget');
    expect(kit.kindOf({ id: 'w.one', size: 2 })).toBeUndefined();
    expect(() => kit.define('widget', { id: 'w.bad', size: -1 })).toThrow(RegistryEntryError);
  });

  it('discovers, indexes and sorts by kind then id', () => {
    const g = kit.define('gadget', { id: 'a.gadget' });
    const w2 = kit.define('widget', { id: 'w.two', size: 1 });
    const w1 = kit.define('widget', { id: 'w.one', size: 1 });
    const found = kit.discover([
      { kind: 'gadget', modules: { './g.ts': { default: g } } },
      { kind: 'widget', modules: { './b.ts': { w2 }, './a.ts': { default: w1, w1 } } },
    ]);
    const index = kit.index(found, { missingHint: (k) => `add a ${k} file` });
    expect(index.list().map((e) => e.id)).toEqual(['w.one', 'w.two', 'a.gadget']);
    expect(index.sourceOf('w.two')).toBe('./b.ts');
    expect(() => index.require('nope', 'widget')).toThrow(
      'Unknown widget "nope" — add a widget file',
    );
    expect(() => index.require('a.gadget', 'widget')).toThrow('is a gadget, not a widget');
  });

  it('fails loading on files without entries, wrong kinds and duplicate ids', () => {
    const g = kit.define('gadget', { id: 'dup' });
    expect(() => kit.discover([{ kind: 'widget', modules: { './x.ts': {} } }])).toThrow(
      /exports no defineWidget/,
    );
    expect(() => kit.discover([{ kind: 'widget', modules: { './x.ts': { g } } }])).toThrow(
      RegistryLoadError,
    );
    const d = kit.define('widget', { id: 'dup', size: 1 });
    expect(() =>
      kit.index([
        { kind: 'gadget', entry: g, source: './a.ts' },
        { kind: 'widget', entry: d, source: './b.ts' },
      ]),
    ).toThrow(/Duplicate id "dup"/);
  });
});

describe('migrations', () => {
  const chain = [
    {
      from: 0,
      to: 1,
      description: 'a',
      up: (d: Record<string, unknown>) => ({ ...d, schemaVersion: 1 }),
    },
  ];
  it('runs the chain and names the app in the newer-file error', () => {
    expect(runMigrations({}, chain).applied).toEqual(['v0→v1: a']);
    expect(() => runMigrations({ schemaVersion: 5 }, chain, { appName: 'JavaLab' })).toThrow(
      'newer JavaLab (schema v5)',
    );
    expect(() => runMigrations('x', chain)).toThrow(MigrationError);
  });
  it('defaults board kinds', () => {
    expect(withDefaultBoardKind([{ id: 'a' }, { id: 'b', kind: 'code' }, 3])).toEqual([
      { id: 'a', kind: 'system' },
      { id: 'b', kind: 'code' },
      3,
    ]);
    expect(withDefaultBoardKind(undefined)).toBeUndefined();
  });
});

describe('command bus + undo', () => {
  it('records one entry per change, undoes and redoes it', () => {
    const doc = { n: 1 };
    const res = executeCommand(doc, (d) => void (d.n = 2), 'Set n');
    expect(res.ok && res.doc).toEqual({ n: 2 });
    if (!res.ok || !res.entry) throw new Error('expected an entry');
    const past: HistoryEntry[] = [res.entry];
    const undone = undoStep({ doc: res.doc, past, future: [] })!;
    expect(undone.doc).toEqual({ n: 1 });
    expect(redoStep(undone)!.doc).toEqual({ n: 2 });
    expect(undoStep({ doc, past: [], future: [] })).toBeNull();
  });
  it('turns CommandError into a reason and no-ops into no entry', () => {
    expect(
      executeCommand(
        { n: 1 },
        () => {
          throw new CommandError('nope');
        },
        'x',
      ),
    ).toEqual({ ok: false, reason: 'nope' });
    const same = { n: 1 };
    expect(executeCommand(same, () => {}, 'x')).toEqual({ ok: true, doc: same, entry: null });
  });
});

describe('workspace kit', () => {
  type B = BaseBoard & { content: string };
  let i = 0;
  const deps = { newId: (k: 'board' | 'project') => `${k}_${++i}`, now: () => 't' };
  const kit = createWorkspaceKit<B, { zoom: number }, { theme: string }>({
    blankBoard: (d, projectId, name) => ({
      id: d.newId('board'),
      projectId,
      name,
      kind: 'code',
      content: '',
    }),
    emptyLayout: () => ({ zoom: 1 }),
    defaultSettings: { theme: 'system' },
  });

  it('creates projects and tabs with unique names and keeps one board per project', () => {
    let data = kit.emptyWorkspaceData(deps);
    const pid = data.projects[0]!.id;
    data = kit.createBoard(data, deps, pid).data;
    data = kit.duplicateBoard(data, deps, data.projects[0]!.boardIds[1]!).data;
    expect(kit.boardsOfProject(data, pid).map((b) => b.name)).toEqual([
      'Board 1',
      'Board 2',
      'Board 2 copy',
    ]);
    expect(Object.values(data.layouts)).toEqual([{ zoom: 1 }, { zoom: 1 }, { zoom: 1 }]);
    const only = kit.emptyWorkspaceData(deps);
    expect(() => kit.deleteBoard(only, deps, only.projects[0]!.boardIds[0]!)).toThrow(
      WorkspaceError,
    );
  });
});

describe('modes and problems', () => {
  const base = {
    label: 'Free',
    description: 'd',
    help: 'h',
    success: 's',
    hintsAllowed: true,
    wantsProblem: false,
    onEnter: () => 0,
    onGraphChange: (s: number) => s,
    onSimResult: (s: number) => s,
    isComplete: () => false,
  };
  it('discovers defined modes sorted by order', () => {
    const reg = createModeRegistryOf({
      './b.ts': { default: defineMode({ ...base, id: 'b', order: 2 }) },
      './a.ts': { default: defineMode({ ...base, id: 'a', order: 1 }) },
    });
    expect(reg.list().map((m) => m.id)).toEqual(['a', 'b']);
    expect(() => defineMode({ ...base, id: 'Bad', order: 0 })).toThrow(/lower-case/);
    expect(() => createModeRegistryOf({ './x.ts': { default: {} } })).toThrow(/not a defineMode/);
  });
  it('filters and facets problem-like entries', () => {
    const p = (title: string, level: number, tags: string[]) => ({
      title,
      level,
      tags,
      docs: { summary: '' },
    });
    const list = [p('Parking lot', 2, ['oop', 'company:amazon']), p('Rate limiter', 1, ['api'])];
    expect(filterProblems(list, {}).map((x) => x.title)).toEqual(['Rate limiter', 'Parking lot']);
    expect(filterProblems(list, { company: 'amazon' }).map((x) => x.title)).toEqual([
      'Parking lot',
    ]);
    expect(filterProblems(list, { query: 'amazon' })).toHaveLength(1);
    expect(problemFacets(list).companies).toEqual([{ id: 'amazon', label: 'Amazon', count: 1 }]);
  });
});

describe('progress subjects', () => {
  it('records every subject kind (J20 adds pattern, quiz and debug) and keeps old files', () => {
    expect(SUBJECT_KINDS).toEqual(['problem', 'lesson', 'pattern', 'quiz', 'debug']);
    const old = JSON.stringify({
      schemaVersion: 1,
      attempts: [
        {
          id: 'a1',
          subjectKind: 'problem',
          subjectId: 'p',
          title: 'P',
          mode: 'guided',
          boardId: 'b',
          startedAt: '2026-01-01T00:00:00.000Z',
          durationMs: 20_000,
          completed: true,
          score: 80,
        },
      ],
    });
    const store = createProgressStore(memoryProgressStorage(old));
    expect(store.getState().warning).toBeNull();
    store.getState().record({
      id: 'a2',
      subjectKind: 'debug',
      subjectId: 'debug.npe',
      title: 'NPE',
      mode: 'debug',
      boardId: 'b2',
      startedAt: '2026-01-02T00:00:00.000Z',
      durationMs: 30_000,
      completed: false,
    });
    expect(progressSummary(store.getState().attempts).map((r) => r.subjectKind)).toEqual([
      'debug',
      'problem',
    ]);
  });
});
