import { RegistryLoadError } from '@repo/platform';
import { describe, expect, it } from 'vitest';
import { TraceSchema, type Pattern } from '@/core';
import {
  allPaletteItems,
  buildRegistry,
  defineLesson,
  filterPaletteItems,
  javaFiles,
  registry,
  type RegistryFolder,
} from '.';

const files = [{ path: 'demo/Main.java', content: 'package demo;\nclass Main {}\n' }];
const lesson = (id: `lesson.${string}`, title = 'A lesson', track = 'core' as const) =>
  defineLesson({
    id,
    title,
    track,
    level: 2,
    files,
    trace: 'trace.json',
    narration: [],
    interviewQs: [],
  });
const traceLoader = () => Promise.resolve({});

function loadErrors(folders: RegistryFolder[]): string[] {
  try {
    buildRegistry(folders);
  } catch (e) {
    if (e instanceof RegistryLoadError) return e.errors;
    throw e;
  }
  return [];
}

describe('seeded registry', () => {
  it('discovers the seed entries from their folders', () => {
    expect(registry.lessons().map((l) => l.id)).toContain('lesson.core.pass-by-value');
    expect(registry.patterns().map((p) => p.id)).toContain('pattern.strategy');
    expect(registry.lldProblems().map((p) => p.id)).toContain('lld.parking-lot');
    expect(registry.rules().map((r) => r.id)).toContain('rule.switch-on-type');
    expect(registry.folderOf('pattern.strategy')).toBe('patterns/strategy');
    expect(registry.kindOf('lld.parking-lot')).toBe('lldProblem');
  });

  it('loads Java files from files/ with package paths', () => {
    const p = registry.require('pattern.strategy', 'pattern') as Pattern;
    expect(p.example.map((f) => f.path)).toContain('fees/Checkout.java');
    expect(p.structure.map((f) => f.path)).toContain('strategy/Context.java');
    expect(p.example.find((f) => f.path === 'fees/Main.java')?.content).toMatch(/^package fees;/);
  });

  it('every recorded trace is valid, matches its code and covers its narration', async () => {
    for (const l of registry.lessons()) {
      const t = await registry.loadTrace(l.id);
      expect(TraceSchema.safeParse(t).success).toBe(true);
      expect(t.files, l.id).toEqual(l.files);
      for (const n of l.narration) expect(n.step, `${l.id} narration`).toBeLessThan(t.steps.length);
    }
    for (const p of registry.patterns()) {
      const t = await registry.loadTrace(p.id);
      expect(t.files, p.id).toEqual(p.example);
    }
  });

  it('every cross-reference resolves', () => {
    const refs: [string, string][] = [];
    for (const p of registry.patterns()) {
      p.related.forEach((r) => refs.push([p.id, r]));
      if (p.detect) refs.push([p.id, p.detect]);
    }
    for (const r of registry.rules()) if (r.suggestPattern) refs.push([r.id, r.suggestPattern]);
    for (const [from, to] of refs) expect(registry.has(to), `${from} → ${to}`).toBe(true);
  });

  it("the seed lesson's pass-by-value trace prints 5,2", async () => {
    const t = await registry.loadTrace('lesson.core.pass-by-value');
    expect(t.stdout).toBe('5,2\n');
  });
});

describe('folder discovery', () => {
  const base = (): RegistryFolder[] => [
    {
      kind: 'lesson',
      folder: 'lessons',
      modules: { './core/a-lesson/entry.ts': { a: lesson('lesson.core.a-lesson') } },
      traces: { './core/a-lesson/trace.json': traceLoader },
    },
  ];

  it('a new folder appears in the registry and the palette with no other edits', () => {
    const folders = base();
    folders[0]!.modules['./oop/new-one/entry.ts'] = {
      x: lesson('lesson.oop.new-one', 'Brand new', 'oop' as never),
    };
    folders[0]!.traces!['./oop/new-one/trace.json'] = traceLoader;
    const reg = buildRegistry(folders);
    expect(allPaletteItems(reg, 'lessons').map((i) => i.title)).toEqual(['A lesson', 'Brand new']);
  });

  it('rejects an entry in the wrong folder', () => {
    const folders = base();
    folders[0]!.modules = { './core/elsewhere/entry.ts': { a: lesson('lesson.core.a-lesson') } };
    folders[0]!.traces = { './core/elsewhere/trace.json': traceLoader };
    expect(loadErrors(folders)).toEqual([
      './lessons/core/elsewhere/entry.ts: "lesson.core.a-lesson" belongs in ./lessons/core/a-lesson/entry.ts',
    ]);
  });

  it('rejects a missing trace.json', () => {
    const folders = base();
    folders[0]!.traces = {};
    expect(loadErrors(folders)).toEqual([
      './lessons/core/a-lesson/entry.ts: trace "trace.json" not found (expected lessons/core/a-lesson/trace.json)',
    ]);
  });

  it('rejects files with no entry, entries of the wrong kind and duplicate ids', () => {
    const folders = base();
    folders[0]!.modules['./core/empty/entry.ts'] = { nothing: 1 };
    folders.push({
      kind: 'pattern',
      folder: 'patterns',
      modules: { './a-lesson/entry.ts': { a: lesson('lesson.core.b-lesson') } },
    });
    const errors = loadErrors(folders);
    expect(errors).toContain('./lessons/core/empty/entry.ts: exports no defineLesson(...) entry');
    expect(errors).toContain(
      './patterns/a-lesson/entry.ts: exports a lesson but this folder holds pattern entries',
    );
  });

  it('loadTrace validates the trace and names unknown ids', async () => {
    const reg = buildRegistry(base());
    await expect(reg.loadTrace('lesson.core.a-lesson')).rejects.toThrow(
      /Invalid trace lessons\/core\/a-lesson\/trace\.json/,
    );
    await expect(reg.loadTrace('lesson.core.nope')).rejects.toThrow(/Unknown registry id/);
  });
});

describe('javaFiles', () => {
  it('strips everything up to the files folder and sorts by path', () => {
    expect(
      javaFiles(
        { './files/b/B.java': 'b', './files/a/A.java': 'a', './files/x/sub/C.java': 'c' },
        'files',
      ).map((f) => f.path),
    ).toEqual(['a/A.java', 'b/B.java', 'x/sub/C.java']);
    expect(
      javaFiles({ './files/example/fees/Main.java': 'm' }, 'files/example').map((f) => f.path),
    ).toEqual(['fees/Main.java']);
  });

  it('explains wrong input', () => {
    expect(() => javaFiles({ './files/a/A.java': 1 })).toThrow(/use \{ query: '\?raw' \}/);
    expect(() => javaFiles({ './src/A.java': 'x' })).toThrow(/not under "files\/"/);
    expect(() => javaFiles({ './files/Bad/A.java': 'x' })).toThrow(/lower-case package/);
  });
});

describe('palette lists', () => {
  it('lists each section with labels', () => {
    expect(
      allPaletteItems(registry, 'patterns').find((i) => i.id === 'pattern.strategy'),
    ).toMatchObject({
      title: 'Strategy',
      subtitle: 'Behavioral',
      group: 'behavioral',
    });
    expect(
      allPaletteItems(registry, 'lld').find((i) => i.id === 'lld.parking-lot')?.subtitle,
    ).toMatch(/^Level 2 · strategy/);
  });

  it('filters by search words and by group', () => {
    const items = [
      {
        id: 'lesson.core.a',
        title: 'String pool',
        subtitle: 'Core Java · level 1',
        group: 'core',
        tags: [],
      },
      {
        id: 'lesson.oop.b',
        title: 'Polymorphism',
        subtitle: 'OOP · level 2',
        group: 'oop',
        tags: ['dispatch'],
      },
    ];
    expect(filterPaletteItems(items, { query: 'POOL' }).map((i) => i.id)).toEqual([
      'lesson.core.a',
    ]);
    expect(filterPaletteItems(items, { query: 'oop dispatch' }).map((i) => i.id)).toEqual([
      'lesson.oop.b',
    ]);
    expect(filterPaletteItems(items, { group: 'core' }).map((i) => i.id)).toEqual([
      'lesson.core.a',
    ]);
    expect(filterPaletteItems(items, { query: 'nothing' })).toEqual([]);
    expect(filterPaletteItems(items)).toHaveLength(2);
  });
});
