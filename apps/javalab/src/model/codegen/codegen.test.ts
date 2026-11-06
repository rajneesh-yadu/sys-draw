/**
 * J07 code generator: each diagram edit gives minimal text edits (checked as exact output),
 * is confirmed by a re-parse, and refuses what it can't do safely with a reason.
 */
import { describe, expect, it } from 'vitest';
import { fixtures, type SourceFile } from '@/core';
import { editCode, parseProject, type DiagramEdit } from '../index';
import { applyEdits } from './text';

const j = (...lines: string[]) => `${lines.join('\n')}\n`;

function edit(files: SourceFile[], e: DiagramEdit) {
  const r = editCode(files, e);
  if (!r.ok) throw new Error(`refused: ${r.reason}`);
  return r;
}
const content = (r: { files: SourceFile[] }, path: string) =>
  r.files.find((f) => f.path === path)!.content;
const refused = (files: SourceFile[], e: DiagramEdit) => {
  const r = editCode(files, e);
  if (r.ok) throw new Error(`expected a refusal for ${e.op}`);
  return r.reason;
};

/** Every line of `before` is still there, in order (the edit only inserted lines/text). */
function onlyInserted(before: string, after: string) {
  const b = before.split('\n');
  let i = 0;
  for (const line of after.split('\n')) if (line === b[i]) i++;
  expect(i).toBe(b.length);
}

const SPOT = {
  path: 'parking/Spot.java',
  content: j(
    'package parking;',
    '',
    'public class Spot {',
    '    private final int number;',
    '',
    '    public Spot(int number) {',
    '        this.number = number;',
    '    }',
    '}',
  ),
};
const FLOOR = {
  path: 'parking/Floor.java',
  content: j('package parking;', '', 'public class Floor {', '}'),
};
const FEE = {
  path: 'parking/pricing/FeeStrategy.java',
  content: j(
    'package parking.pricing;',
    '',
    'import java.time.Duration;',
    '',
    'public interface FeeStrategy {',
    '    long fee(Duration stay);',
    '',
    '    default String name() {',
    '        return "fee";',
    '    }',
    '}',
  ),
};

describe('applyEdits', () => {
  it('applies edits by offset, keeps same-offset inserts in order, rejects overlaps', () => {
    expect(
      applyEdits('abcdef', [
        { start: 1, end: 3, text: 'X' },
        { start: 4, end: 4, text: '1' },
        { start: 4, end: 4, text: '2' },
      ]),
    ).toBe('aXd12ef');
    expect(() =>
      applyEdits('abc', [
        { start: 0, end: 2, text: '' },
        { start: 1, end: 1, text: 'x' },
      ]),
    ).toThrow();
  });
});

describe('add type', () => {
  it('creates a file in the package folder', () => {
    const r = edit([SPOT], {
      op: 'add-type',
      kind: 'abstract',
      name: 'Vehicle',
      pkg: 'parking.model',
    });
    expect(r.created).toEqual(['parking/model/Vehicle.java']);
    expect(content(r, 'parking/model/Vehicle.java')).toBe(
      j('package parking.model;', '', 'public abstract class Vehicle {', '}'),
    );
    expect(r.model.types.find((t) => t.fqn === 'parking.model.Vehicle')?.kind).toBe('abstract');
    for (const kind of ['class', 'interface', 'enum', 'record'] as const) {
      const x = edit([], { op: 'add-type', kind, name: 'T', pkg: '' });
      expect(x.model.types[0]?.kind).toBe(kind);
      expect(x.created).toEqual(['T.java']);
    }
  });
  it('refuses bad names and duplicates', () => {
    expect(
      refused([SPOT], { op: 'add-type', kind: 'class', name: 'Spot', pkg: 'parking' }),
    ).toMatch(/already exists/);
    expect(refused([], { op: 'add-type', kind: 'class', name: 'class', pkg: '' })).toMatch(
      /not a valid type name/,
    );
    expect(refused([], { op: 'add-type', kind: 'class', name: 'A', pkg: 'a..b' })).toMatch(
      /package/,
    );
  });
});

describe('fields', () => {
  it('adds a field after the last field, with the imports it needs', () => {
    const r = edit([SPOT, FLOOR], {
      op: 'add-field',
      type: 'parking.Spot',
      name: 'floors',
      fieldType: 'List<Floor>',
      visibility: 'protected',
    });
    expect(content(r, SPOT.path)).toBe(
      j(
        'package parking;',
        '',
        'import java.util.List;',
        '',
        'public class Spot {',
        '    private final int number;',
        '    protected List<Floor> floors;',
        '',
        '    public Spot(int number) {',
        '        this.number = number;',
        '    }',
        '}',
      ),
    );
    onlyInserted(SPOT.content, content(r, SPOT.path));
    expect(r.changed).toEqual([SPOT.path]);
    expect(r.files.find((f) => f.path === FLOOR.path)).toBe(FLOOR); // untouched: same object
  });

  it('opens an empty body, and handles records, interfaces and enums', () => {
    const r = edit([FLOOR], {
      op: 'add-field',
      type: 'parking.Floor',
      name: 'LEVELS',
      fieldType: 'int',
      visibility: 'public',
      static: true,
      final: true,
    });
    expect(content(r, FLOOR.path)).toBe(
      j(
        'package parking;',
        '',
        'public class Floor {',
        '    public static final int LEVELS = 0;',
        '}',
      ),
    );
    const rec = { path: 'R.java', content: j('record R(int a) {}') };
    expect(
      content(
        edit([rec], { op: 'add-field', type: 'R', name: 'b', fieldType: 'String' }),
        'R.java',
      ),
    ).toBe(j('record R(int a, String b) {}'));
    const iface = { path: 'I.java', content: j('interface I {', '  void f();', '}') };
    expect(
      content(
        edit([iface], { op: 'add-field', type: 'I', name: 'MAX', fieldType: 'int' }),
        'I.java',
      ),
    ).toBe(j('interface I {', '  int MAX = 0;', '', '  void f();', '}'));
    const en = { path: 'E.java', content: j('enum E {', '    A, B', '}') };
    expect(
      content(edit([en], { op: 'add-field', type: 'E', name: 'code', fieldType: 'int' }), 'E.java'),
    ).toBe(j('enum E {', '    A, B;', '', '    private int code;', '}'));
    const empty = { path: 'F.java', content: j('enum F {}') };
    expect(
      content(
        edit([empty], { op: 'add-field', type: 'F', name: 'code', fieldType: 'int' }),
        'F.java',
      ),
    ).toBe(j('enum F {', '    ;', '', '    private int code;', '}'));
  });

  it('renames the declaration and its uses in the type, not other names', () => {
    const src = {
      path: 'A.java',
      content: j(
        'class A {',
        '  private int count;',
        '  A(int count) { this.count = count; }',
        '  int count() { return count + other.count; }',
        '  // count stays in comments',
        '  A other;',
        '}',
      ),
    };
    const r = edit([src], {
      op: 'rename-member',
      type: 'A',
      member: { kind: 'field', name: 'count' },
      to: 'total',
    });
    expect(content(r, 'A.java')).toBe(
      j(
        'class A {',
        '  private int total;',
        '  A(int total) { this.total = total; }',
        '  int count() { return total + other.count; }',
        '  // count stays in comments',
        '  A other;',
        '}',
      ),
    );
    expect(
      refused([src], {
        op: 'rename-member',
        type: 'A',
        member: { kind: 'field', name: 'count' },
        to: 'other',
      }),
    ).toMatch(/already has a field/);
  });

  it('deletes one declarator, a whole declaration, a record component, an enum constant', () => {
    const p = {
      path: 'P.java',
      content: j(
        'class P {',
        '  int x, y;',
        '',
        '  /** The label. */',
        '  String label;',
        '',
        '  void f() {}',
        '}',
      ),
    };
    const del = (files: SourceFile[], type: string, name: string, path: string) =>
      content(edit(files, { op: 'delete-member', type, member: { kind: 'field', name } }), path);
    expect(del([p], 'P', 'y', 'P.java')).toBe(
      j(
        'class P {',
        '  int x;',
        '',
        '  /** The label. */',
        '  String label;',
        '',
        '  void f() {}',
        '}',
      ),
    );
    expect(del([p], 'P', 'label', 'P.java')).toBe(
      j('class P {', '  int x, y;', '', '  void f() {}', '}'),
    );
    const rec = { path: 'R.java', content: j('record R(int a, String b) {}') };
    expect(del([rec], 'R', 'a', 'R.java')).toBe(j('record R(String b) {}'));
    const en = { path: 'E.java', content: j('enum E { A, B, C }') };
    expect(del([en], 'E', 'C', 'E.java')).toBe(j('enum E { A, B }'));
  });

  it('changes visibility, static and final in canonical order', () => {
    const a = {
      path: 'A.java',
      content: j('class A {', '  @Deprecated', '  int a;', '  public final String b = "";', '}'),
    };
    let r = edit([a], {
      op: 'set-modifiers',
      type: 'A',
      member: { kind: 'field', name: 'a' },
      visibility: 'private',
      static: true,
      final: true,
    });
    expect(content(r, 'A.java')).toBe(
      j(
        'class A {',
        '  @Deprecated',
        '  private static final int a;',
        '  public final String b = "";',
        '}',
      ),
    );
    r = edit([a], {
      op: 'set-modifiers',
      type: 'A',
      member: { kind: 'field', name: 'b' },
      visibility: 'package',
      final: false,
      static: true,
    });
    expect(content(r, 'A.java')).toBe(
      j('class A {', '  @Deprecated', '  int a;', '  static String b = "";', '}'),
    );
    expect(r.model.types[0]!.fields[1]).toMatchObject({
      visibility: 'package',
      static: true,
      final: false,
    });
  });
});

describe('methods', () => {
  it('adds methods, constructors and abstract methods with bodies that compile', () => {
    let r = edit([SPOT, FLOOR], {
      op: 'add-method',
      type: 'parking.Spot',
      name: 'fits',
      params: [
        { name: 'floor', type: 'Floor' },
        { name: 'sizes', type: 'Map<String, Integer>' },
      ],
      returns: 'boolean',
    });
    expect(content(r, SPOT.path)).toBe(
      j(
        'package parking;',
        '',
        'import java.util.Map;',
        '',
        'public class Spot {',
        '    private final int number;',
        '',
        '    public Spot(int number) {',
        '        this.number = number;',
        '    }',
        '',
        '    public boolean fits(Floor floor, Map<String, Integer> sizes) {',
        '        return false;',
        '    }',
        '}',
      ),
    );
    r = edit([FLOOR], {
      op: 'add-method',
      type: 'parking.Floor',
      name: 'Floor',
      params: [{ name: 'level', type: 'int' }],
    });
    expect(content(r, FLOOR.path)).toBe(
      j(
        'package parking;',
        '',
        'public class Floor {',
        '    public Floor(int level) {',
        '    }',
        '}',
      ),
    );
    expect(r.model.types[0]!.methods[0]).toMatchObject({ name: 'Floor', returns: '' });
    const abs = { path: 'V.java', content: j('abstract class V {', '}') };
    r = edit([abs], {
      op: 'add-method',
      type: 'V',
      name: 'wheels',
      returns: 'int',
      abstract: true,
      visibility: 'protected',
    });
    expect(content(r, 'V.java')).toBe(
      j('abstract class V {', '    protected abstract int wheels();', '}'),
    );
    expect(
      refused([FLOOR], { op: 'add-method', type: 'parking.Floor', name: 'x', abstract: true }),
    ).toMatch(/Make Floor abstract/);
  });

  it('adds interface methods as abstract, default or static', () => {
    const type = 'parking.pricing.FeeStrategy';
    let r = edit([FEE], { op: 'add-method', type, name: 'cap', returns: 'long' });
    expect(content(r, FEE.path)).toContain(
      '    default String name() {\n        return "fee";\n    }\n\n    long cap();\n}',
    );
    r = edit([FEE], { op: 'add-method', type, name: 'flat', static: true, returns: 'FeeStrategy' });
    expect(content(r, FEE.path)).toContain(
      '    static FeeStrategy flat() {\n        return null;\n    }\n}',
    );
  });

  it('renames a method and its calls in the type; deletes it with its comment', () => {
    const s = {
      path: 'S.java',
      content: j(
        'class S {',
        '  boolean isFree() { return true; }',
        '',
        '  /** Takes it. */',
        '  void take() { if (isFree()) this.isFree(); other.isFree(); }',
        '  S other;',
        '}',
      ),
    };
    const r = edit([s], {
      op: 'rename-member',
      type: 'S',
      member: { kind: 'method', index: 0 },
      to: 'available',
    });
    expect(content(r, 'S.java')).toBe(
      j(
        'class S {',
        '  boolean available() { return true; }',
        '',
        '  /** Takes it. */',
        '  void take() { if (available()) this.available(); other.isFree(); }',
        '  S other;',
        '}',
      ),
    );
    const d = edit([s], { op: 'delete-member', type: 'S', member: { kind: 'method', index: 1 } });
    // The comment goes with the method; the blank line that separated it stays.
    expect(content(d, 'S.java')).toBe(
      j('class S {', '  boolean isFree() { return true; }', '', '  S other;', '}'),
    );
    expect(
      refused([SPOT], {
        op: 'rename-member',
        type: 'parking.Spot',
        member: { kind: 'method', index: 0 },
        to: 'X',
      }),
    ).toMatch(/Rename the class/);
  });
});

describe('relations', () => {
  it('realization adds implements, stubs for abstract methods and their imports', () => {
    const hourly = {
      path: 'parking/pricing/Hourly.java',
      content: j('package parking.pricing;', '', 'public class Hourly {', '}'),
    };
    const e: DiagramEdit = {
      op: 'add-relation',
      from: 'parking.pricing.Hourly',
      to: 'parking.pricing.FeeStrategy',
      kind: 'realization',
    };
    const r = edit([FEE, hourly], e);
    expect(content(r, hourly.path)).toBe(
      j(
        'package parking.pricing;',
        '',
        'import java.time.Duration;',
        '',
        'public class Hourly implements FeeStrategy {',
        '    @Override',
        '    public long fee(Duration stay) {',
        '        return 0L;',
        '    }',
        '}',
      ),
    );
    expect(r.model.relations).toContainEqual({ from: e.from, to: e.to, kind: 'realization' });
    expect(refused(r.files, e)).toMatch(/already implements/);
  });

  it('inheritance goes before implements, imports across packages, and checks Java rules', () => {
    const files = [
      {
        path: 'v/Vehicle.java',
        content: j(
          'package v;',
          '',
          'public abstract class Vehicle {',
          '    public abstract int wheels();',
          '    public String plate() { return ""; }',
          '}',
        ),
      },
      {
        path: 'c/Car.java',
        content: j(
          'package c;',
          '',
          'public class Car implements Comparable<Car> {',
          '    public int compareTo(Car o) { return 0; }',
          '}',
        ),
      },
      { path: 'v/Bike.java', content: j('package v;', '', 'public final class Bike {}') },
      { path: 'v/Color.java', content: j('package v;', '', 'public enum Color { RED }') },
    ];
    const rel = (from: string, to: string, kind: 'inheritance' | 'realization'): DiagramEdit => ({
      op: 'add-relation',
      from,
      to,
      kind,
    });
    const r = edit(files, rel('c.Car', 'v.Vehicle', 'inheritance'));
    expect(content(r, 'c/Car.java')).toBe(
      j(
        'package c;',
        '',
        'import v.Vehicle;',
        '',
        'public class Car extends Vehicle implements Comparable<Car> {',
        '    public int compareTo(Car o) { return 0; }',
        '',
        '    @Override',
        '    public int wheels() {',
        '        return 0;',
        '    }',
        '}',
      ),
    );
    expect(refused(r.files, rel('c.Car', 'v.Bike', 'inheritance'))).toMatch(/one superclass/);
    expect(refused(files, rel('c.Car', 'v.Bike', 'inheritance'))).toMatch(/final/);
    expect(refused(files, rel('v.Color', 'v.Vehicle', 'inheritance'))).toMatch(/can't extend/);
    expect(refused(files, rel('c.Car', 'v.Color', 'inheritance'))).toMatch(/can't be extended/);
    expect(refused(files, rel('v.Vehicle', 'v.Vehicle', 'inheritance'))).toMatch(/cycle/);
    expect(refused(files, rel('c.Car', 'v.Vehicle', 'realization'))).toMatch(/draw inheritance/);
  });

  it('interface to interface is extends; sealed parents need permits first', () => {
    const files = [
      { path: 'A.java', content: j('interface A { void a(); }') },
      { path: 'B.java', content: j('interface B {}') },
      { path: 'S.java', content: j('sealed interface S permits X {}') },
      { path: 'X.java', content: j('final class X implements S {}') },
      { path: 'Y.java', content: j('class Y {}') },
    ];
    const r = edit(files, { op: 'add-relation', from: 'B', to: 'A', kind: 'realization' });
    expect(content(r, 'B.java')).toBe(j('interface B extends A {}'));
    expect(r.model.relations).toContainEqual({ from: 'B', to: 'A', kind: 'inheritance' });
    expect(refused(files, { op: 'add-relation', from: 'Y', to: 'S', kind: 'realization' })).toMatch(
      /sealed/,
    );
  });

  it('has-a relations write fields the parser reads back as that relation', () => {
    const files = [SPOT, FLOOR];
    const has = (
      from: string,
      to: string,
      kind: 'composition' | 'aggregation' | 'association',
      extra = {},
    ) => edit(files, { op: 'add-relation', from, to, kind, ...extra });
    const comp = has('parking.Floor', 'parking.Spot', 'composition', { many: true });
    expect(content(comp, FLOOR.path)).toBe(
      j(
        'package parking;',
        '',
        'import java.util.ArrayList;',
        'import java.util.List;',
        '',
        'public class Floor {',
        '    private final List<Spot> spots = new ArrayList<>();',
        '}',
      ),
    );
    const one = has('parking.Floor', 'parking.Spot', 'composition', { name: 'entrance' });
    expect(content(one, FLOOR.path)).toContain('    private final Spot entrance = new Spot(0);\n');
    const agg = has('parking.Floor', 'parking.Spot', 'aggregation', { many: true });
    expect(content(agg, FLOOR.path)).toBe(
      j(
        'package parking;',
        '',
        'import java.util.ArrayList;',
        'import java.util.List;',
        '',
        'public class Floor {',
        '    private final List<Spot> spots = new ArrayList<>();',
        '',
        '    public void addSpot(Spot spot) {',
        '        spots.add(spot);',
        '    }',
        '}',
      ),
    );
    const set = has('parking.Spot', 'parking.Floor', 'aggregation');
    expect(content(set, SPOT.path)).toBe(
      j(
        'package parking;',
        '',
        'public class Spot {',
        '    private final int number;',
        '    private Floor floor;',
        '',
        '    public Spot(int number) {',
        '        this.number = number;',
        '    }',
        '',
        '    public void setFloor(Floor floor) {',
        '        this.floor = floor;',
        '    }',
        '}',
      ),
    );
    const assoc = has('parking.Spot', 'parking.Floor', 'association');
    expect(content(assoc, SPOT.path)).toContain(
      '    private final int number;\n    private Floor floor;\n\n',
    );
    const cases = [
      [comp, 'composition', '0..*'],
      [one, 'composition', '1'],
      [agg, 'aggregation', '0..*'],
      [set, 'aggregation', '1'],
      [assoc, 'association', '1'],
    ] as const;
    for (const [r, kind, to] of cases) {
      expect(r.model.relations.some((x) => x.kind === kind && x.multiplicity?.to === to)).toBe(
        true,
      );
    }
    const fee = 'parking.pricing.FeeStrategy';
    expect(
      refused([FEE, FLOOR], {
        op: 'add-relation',
        from: 'parking.Floor',
        to: fee,
        kind: 'composition',
      }),
    ).toMatch(/can't be created with new/);
    expect(
      refused([FEE, FLOOR], {
        op: 'add-relation',
        from: fee,
        to: 'parking.Floor',
        kind: 'association',
      }),
    ).toMatch(/interfaces can't hold/);
    expect(
      refused(files, {
        op: 'add-relation',
        from: 'parking.Floor',
        to: 'parking.Spot',
        kind: 'association',
        name: 'x y',
      }),
    ).toMatch(/not a valid field name/);
  });
});

describe('safety', () => {
  it('refuses to edit a file with a syntax error, and type text that is not a type', () => {
    const bad = { path: 'parking/B.java', content: 'package parking;\nclass B { int x }\n' };
    const good = { path: 'parking/B.java', content: 'package parking;\nclass B { int x; }\n' };
    const add: DiagramEdit = {
      op: 'add-relation',
      from: 'parking.B',
      to: 'parking.Spot',
      kind: 'association',
    };
    // The session keeps B's last good declarations, but the file itself can't be edited.
    expect(editCode([SPOT, good], add).ok).toBe(true);
    const model = parseProject([SPOT, good]);
    const r = editCode([SPOT, bad], add, { model });
    expect(r).toEqual({
      ok: false,
      reason: expect.stringMatching(/Fix the syntax error in parking\/B.java \(line 2\)/),
    });
    expect(
      refused([good], {
        op: 'add-field',
        type: 'parking.B',
        name: 'y',
        fieldType: 'int; void z()',
      }),
    ).toMatch(/not a Java type/);
  });

  it('works on the parking-lot fixture without touching other files', () => {
    const before = parseProject(fixtures.parkingLotFiles);
    const r = edit(fixtures.parkingLotFiles, {
      op: 'add-field',
      type: 'parking.ParkingSpot',
      name: 'ev',
      fieldType: 'boolean',
    });
    expect(r.changed).toEqual(['parking/ParkingSpot.java']);
    expect(r.model.types.length).toBe(before.types.length);
    onlyInserted(fixtures.parkingLotFiles[1]!.content, content(r, 'parking/ParkingSpot.java'));
  });
});
