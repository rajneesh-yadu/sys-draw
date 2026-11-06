import { describe, expect, it } from 'vitest';
import {
  CodeModelSchema,
  type CodeModel,
  type FieldModel,
  type MethodModel,
  type Relation,
} from '@/core';
import { MODEL_FIXTURES, type TypeExpectation } from './fixtures';
import { createModelClient, ModelSession, parseProject, parseTypeRef } from './index';

const VIS = { public: '+', private: '-', protected: '#', package: '~' } as const;

const relation = (r: Relation) =>
  `${r.kind} ${r.from} -> ${r.to}${r.label || r.multiplicity?.to ? ` [${[r.label, r.multiplicity?.to].filter(Boolean).join(' ')}]` : ''}`;
const field = (f: FieldModel) =>
  `${VIS[f.visibility]}${f.static ? 'static ' : ''}${f.final ? 'final ' : ''}${f.name}: ${f.type}`;
const method = (m: MethodModel) =>
  `${VIS[m.visibility]}${m.static ? 'static ' : ''}${m.abstract ? 'abstract ' : ''}${m.override ? '@Override ' : ''}${m.name}(${m.params
    .map((p) => `${p.name}: ${p.type}`)
    .join(', ')})${m.returns ? `: ${m.returns}` : ''}`;

function summary(model: CodeModel, fqn: string, want: TypeExpectation) {
  const t = model.types.find((x) => x.fqn === fqn);
  if (!t) return undefined;
  const got: Record<string, unknown> = { kind: t.kind };
  if (want.extends !== undefined) got.extends = t.extends;
  if (want.implements) got.implements = t.implements;
  if (want.permits) got.permits = t.permits;
  if (want.modifiers) got.modifiers = t.modifiers;
  if (want.typeParams) got.typeParams = t.typeParams;
  if (want.fields) got.fields = t.fields.map(field);
  if (want.methods) got.methods = t.methods.map(method);
  if (want.calls) {
    got.calls = Object.fromEntries(
      Object.keys(want.calls).map((n) => [n, t.methods.find((m) => m.name === n)?.calls]),
    );
  }
  if (want.instantiates) {
    got.instantiates = Object.fromEntries(
      Object.keys(want.instantiates).map((n) => [
        n,
        t.methods.find((m) => m.name === n)?.instantiates,
      ]),
    );
  }
  return got;
}

describe('parser fixtures', () => {
  it('has ten fixtures', () => expect(MODEL_FIXTURES).toHaveLength(10));

  for (const fx of MODEL_FIXTURES) {
    describe(fx.name, () => {
      const model = parseProject(fx.files);

      it('produces a valid CodeModel', () => {
        const r = CodeModelSchema.safeParse(model);
        expect(r.success ? [] : r.error.issues).toEqual([]);
      });

      it('extracts the expected types', () => {
        for (const [fqn, want] of Object.entries(fx.types)) {
          expect(summary(model, fqn, want), fqn).toEqual(want);
        }
      });

      it('derives the expected relations', () => {
        expect(model.relations.map(relation).sort()).toEqual(fx.relations);
      });

      it('reports the expected diagnostics', () => {
        expect(
          model.diagnostics.map(
            (d) => `${d.file}:${d.range.startLine}:${d.range.startColumn} ${d.message}`,
          ),
        ).toEqual(fx.diagnostics ?? []);
      });
    });
  }
});

describe('ranges', () => {
  it('are 1-based and end on the last character', () => {
    const m = parseProject([
      { path: 'A.java', content: 'class A {\n  int count;\n  void f() {}\n}\n' },
    ]);
    const a = m.types[0]!;
    expect(a.range).toEqual({ startLine: 1, startColumn: 1, endLine: 4, endColumn: 1 });
    expect(a.fields[0]!.range).toEqual({ startLine: 2, startColumn: 3, endLine: 2, endColumn: 12 });
    expect(a.methods[0]!.range).toEqual({
      startLine: 3,
      startColumn: 3,
      endLine: 3,
      endColumn: 13,
    });
    const bad = parseProject([{ path: 'B.java', content: 'class B {\n  int x = #;\n}\n' }]);
    expect(bad.diagnostics[0]!.range).toEqual({
      startLine: 2,
      startColumn: 11,
      endLine: 2,
      endColumn: 11,
    });
  });
});

describe('ModelSession', () => {
  const v1 = { path: 'p/A.java', content: 'package p;\nclass A { B b = new B(); }\n' };
  const b = { path: 'p/B.java', content: 'package p;\nclass B {}\n' };

  it('keeps the last good declarations of a file while it has a syntax error', () => {
    const s = new ModelSession();
    expect(s.update([v1, b]).relations.map(relation)).toEqual(['composition p.A -> p.B [b 1]']);
    const broken = s.update([{ ...v1, content: 'package p;\nclass A { B b = new B() }\n' }, b]);
    expect(broken.types.map((t) => t.fqn)).toEqual(['p.A', 'p.B']);
    expect(broken.relations).toHaveLength(1);
    expect(broken.diagnostics.map((d) => d.message)).toEqual([
      "Syntax error: expected ';' but found '}'",
    ]);
    const fixed = s.update([{ ...v1, content: 'package p;\nclass A { B other; }\n' }, b]);
    expect(fixed.diagnostics).toEqual([]);
    expect(fixed.relations.map(relation)).toEqual(['association p.A -> p.B [other 1]']);
  });

  it('forgets deleted files and returns fresh objects each update', () => {
    const s = new ModelSession();
    const first = s.update([v1, b]);
    const second = s.update([v1]);
    expect(second.types.map((t) => t.fqn)).toEqual(['p.A']);
    expect(second.diagnostics.map((d) => d.message)).toEqual([
      'cannot find symbol: class B',
      'cannot find symbol: class B',
    ]);
    expect(second.types[0]).not.toBe(first.types[0]);
    expect(first.relations).toHaveLength(1);
  });
});

describe('type refs', () => {
  it('parses nested generics, wildcards, arrays and varargs', () => {
    expect(parseTypeRef('Map<String, List<? extends Spot>>[]')).toEqual({
      name: 'Map',
      dims: 1,
      args: [
        { name: 'String', args: [], dims: 0 },
        { name: 'List', dims: 0, args: [{ name: 'Spot', args: [], dims: 0, wildcard: true }] },
      ],
    });
    expect(parseTypeRef('String...')).toEqual({ name: 'String', args: [], dims: 1 });
    expect(parseTypeRef('java.util.Map.Entry<K, V>')?.name).toBe('java.util.Map.Entry');
  });
});

describe('model client', () => {
  it('parses synchronously in-thread when there is no Worker (tests, Node)', async () => {
    const c = createModelClient();
    expect(c.sync).toBe(true);
    expect(c.parseSync([{ path: 'A.java', content: 'class A {}' }]).types[0]!.fqn).toBe('A');
    const m = await c.parse([{ path: 'B.java', content: 'class B {}' }]);
    expect(m.types.map((t) => t.fqn)).toEqual(['B']);
  });

  it('coalesces requests to a worker: only the newest pending set is sent', async () => {
    const sent: { id: number; files: { path: string }[] }[] = [];
    const fake = {
      onmessage: null as ((e: MessageEvent) => void) | null,
      postMessage(msg: { id: number; files: { path: string }[] }) {
        sent.push(msg);
      },
      terminate() {},
    };
    const c = createModelClient({ createWorker: () => fake as unknown as Worker });
    expect(c.sync).toBe(false);
    const p1 = c.parse([{ path: 'A.java', content: '' }]);
    const p2 = c.parse([{ path: 'B.java', content: '' }]);
    const p3 = c.parse([{ path: 'C.java', content: '' }]);
    expect(sent.map((s) => s.files[0]!.path)).toEqual(['A.java']);
    const reply = (id: number, fqn: string) =>
      fake.onmessage!({
        data: { id, ok: true, model: { types: [{ fqn }], relations: [], diagnostics: [] } },
      } as MessageEvent);
    reply(sent[0]!.id, 'A');
    expect(sent.map((s) => s.files[0]!.path)).toEqual(['A.java', 'C.java']);
    reply(sent[1]!.id, 'C');
    const fqns = (await Promise.all([p1, p2, p3])).map((m) => m.types[0]!.fqn);
    expect(fqns).toEqual(['C', 'C', 'C']);
  });
});

describe('performance', () => {
  it('parses 2,000 lines in under 300 ms', () => {
    const files = Array.from({ length: 20 }, (_, i) => ({
      path: `perf/C${i}.java`,
      content: perfClass(i),
    }));
    const lines = files.reduce((n, f) => n + f.content.split('\n').length, 0);
    expect(lines).toBeGreaterThanOrEqual(2000);
    parseProject([{ path: 'W.java', content: 'class W { void f() { int a = 1; } }' }]); // warm the JIT
    // Best of three cold parses (fresh session, no cache): other test files share the CPU.
    let ms = Infinity;
    let m = parseProject([]);
    for (let run = 0; run < 3; run++) {
      const t0 = performance.now();
      m = parseProject(files);
      ms = Math.min(ms, performance.now() - t0);
    }
    console.info(`[perf] ${lines} lines parsed in ${ms.toFixed(0)} ms`);
    expect(m.types).toHaveLength(20);
    expect(m.diagnostics).toEqual([]);
    expect(ms).toBeLessThan(300);
  });
});

function perfClass(i: number): string {
  const next = `C${(i + 1) % 20}`;
  let s = `package perf;\n\nimport java.util.ArrayList;\nimport java.util.List;\n\npublic class C${i} {\n`;
  s += `    private final List<${next}> peers = new ArrayList<>();\n    private int count;\n\n`;
  for (let m = 0; m < 10; m++) {
    s += `    public int step${m}(int a, ${next} other) {\n`;
    s += `        int x = a + ${m};\n`;
    s += `        for (int k = 0; k < a; k++) {\n`;
    s += `            if (k % 2 == 0) {\n                x += other.step${m}(k, null);\n`;
    s += `            } else {\n                peers.add(other);\n            }\n        }\n`;
    s += `        count++;\n        return x * 2;\n    }\n\n`;
  }
  return `${s}}\n`;
}
