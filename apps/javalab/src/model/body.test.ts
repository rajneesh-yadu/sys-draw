/** J14: body facts on MethodModel.body and `volatile` on fields, for the review rules. */
import { describe, expect, it } from 'vitest';
import { CodeModelSchema, type MethodModel } from '@/core';
import { parseProject } from './index';

const src = (path: string, ...lines: string[]) => ({ path, content: `${lines.join('\n')}\n` });

const model = parseProject([
  src(
    'demo/Lot.java',
    'package demo;',
    'import java.util.*;',
    'public class Lot {',
    '  private static volatile Lot instance;',
    '  private final List<String> spots = new ArrayList<>();',
    '  private int count;',
    '  public static int total;',
    '  private Lot() {}',
    '  public static Lot get() {',
    '    if (instance == null) { synchronized (Lot.class) { if (instance == null) instance = new Lot(); } }',
    '    return instance;',
    '  }',
    '  public synchronized void park(String p) { spots.add(p); count++; Lot.total += 1; }',
    '  public List<String> spots() { return spots; }',
    '  public int kind(Object o, Kind k) {',
    '    switch (k) { case CAR: case BIKE: return 1; default: return 0; }',
    '  }',
    '  public String name(Object o) {',
    '    if (o instanceof String s) return s;',
    '    else if (o instanceof Integer) return "int";',
    '    else if ("x".equals(o)) return "x";',
    '    return switch (o) { case Long l -> "long"; case Double d -> "double"; default -> "?"; };',
    '  }',
    '  public void load() {',
    '    try { park("a"); } catch (Exception e) { } catch (Error e) { throw e; }',
    '  }',
    '  public void nothing() {}',
    '  public int zero() { return 0; }',
    '  public void refuse() { throw new UnsupportedOperationException(); }',
    '}',
  ),
  src('demo/Kind.java', 'package demo;', 'public enum Kind { CAR, BIKE }'),
  src('demo/Shape.java', 'package demo;', 'public interface Shape { double area(); }'),
]);
const lot = model.types.find((t) => t.fqn === 'demo.Lot')!;
const m = (name: string) => lot.methods.find((x) => x.name === name)!.body!;

describe('body facts (J14)', () => {
  it('keeps the model valid', () => {
    const r = CodeModelSchema.safeParse(model);
    expect(r.success ? [] : r.error.issues).toEqual([]);
    expect(model.diagnostics).toEqual([]);
  });

  it('marks volatile fields only', () => {
    expect(lot.fields.find((f) => f.name === 'instance')?.volatile).toBe(true);
    expect(lot.fields.find((f) => f.name === 'count')).not.toHaveProperty('volatile');
  });

  it('lazy init, locks and synchronized', () => {
    expect(m('get')).toMatchObject({ lazyInit: ['instance'], lockBlocks: 1, synchronized: false });
    expect(m('park').synchronized).toBe(true);
  });

  it('field uses, writes (incl. ++, Owner.f and mutating calls) and returned fields', () => {
    expect(m('park').writes.sort()).toEqual(['count', 'spots', 'total']);
    expect(m('park').uses.sort()).toEqual(['count', 'spots', 'total']);
    expect(m('spots').returnsFields).toEqual(['spots']);
    expect(m('spots').writes).toEqual([]);
  });

  it('switches with labels and patterns', () => {
    expect(m('kind').switches).toMatchObject([
      { selector: 'k', labels: ['CAR', 'BIKE'], patterns: [] },
    ]);
    expect(m('kind').switches[0]!.range.startLine).toBe(16);
    expect(m('name').switches).toMatchObject([
      { selector: 'o', labels: [], patterns: ['Long', 'Double'] },
    ]);
  });

  it('if-else type-test chains', () => {
    expect(m('name').typeTests).toEqual([
      expect.objectContaining({ subject: 'o', kind: 'instanceof', tests: ['String', 'Integer'] }),
    ]);
  });

  it('catches: types, empty, rethrows', () => {
    expect(
      m('load').catches.map(({ types, empty, rethrows }) => ({ types, empty, rethrows })),
    ).toEqual([
      { types: ['Exception'], empty: true, rethrows: false },
      { types: ['Error'], empty: false, rethrows: true },
    ]);
  });

  it('trivial bodies and UnsupportedOperationException', () => {
    expect(m('nothing')).toMatchObject({ statements: 0, trivial: true });
    expect(m('zero')).toMatchObject({ statements: 1, trivial: true });
    expect(m('refuse')).toMatchObject({ trivial: true, throwsUnsupported: true });
    expect(m('park').trivial).toBe(false);
  });

  it('abstract methods have no body facts', () => {
    const area: MethodModel = model.types.find((t) => t.name === 'Shape')!.methods[0]!;
    expect(area.body).toBeUndefined();
  });
});
