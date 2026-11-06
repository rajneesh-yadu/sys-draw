/** Pure parts of the class diagram: UML view model, notation, geometry and elk layout. */
import { describe, expect, it } from 'vitest';
import { fixtures, RELATION_KINDS, type DiagramLayout } from '@/core';
import { parseProject } from '@/model';
import { allRelationsFiles } from './fixtures/all-relations';
import { elkPositions, layoutNewTypes, NEW_BLOCK_GAP, placedBounds } from './layout';
import { borderPoint, floatingEnds, NOTATION, parallelOffsets } from './notation';
import { boxSize, buildView, findAtCursor, lineTarget, shortType, toBox } from './uml';
import { badgesFrom, overlayFrom } from './overlay';

const lot = fixtures.parkingLotModel;
const all = parseProject(allRelationsFiles);
const box = (fqn: string, model = all) => toBox(model.types.find((t) => t.fqn === fqn)!);

describe('UML boxes', () => {
  it('parking-lot fixture: members with visibility symbols and short types', () => {
    const b = box('parking.ParkingLot', lot);
    expect(b.stereotype).toBeUndefined();
    expect(b.fields.map((f) => `${f.symbol} ${f.text}`)).toEqual([
      '- name: String',
      '- spots: List<ParkingSpot>',
    ]);
    expect(b.methods.map((m) => `${m.symbol} ${m.text}`)).toEqual([
      '+ ParkingLot(name: String, spotCount: int)',
      '+ park(vehicle: Vehicle): int',
      '+ freeSpots(): int',
    ]);
    expect(b.methods[0]!.kind).toBe('constructor');
    expect(box('parking.Vehicle', lot).stereotype).toBe('record');
  });

  it('stereotypes, italics, static and abstract members', () => {
    expect(box('parking.pricing.FeeStrategy')).toMatchObject({
      stereotype: 'interface',
      italicName: true,
    });
    expect(box('parking.Vehicle')).toMatchObject({ stereotype: 'abstract', italicName: true });
    expect(box('parking.Size').stereotype).toBe('enum');
    expect(box('parking.Ticket').stereotype).toBe('record');
    expect(box('parking.Car')).toMatchObject({ stereotype: undefined, italicName: false });

    const parkingLot = box('parking.ParkingLot');
    expect(parkingLot.fields.find((f) => f.text.startsWith('lots'))?.static).toBe(true);
    expect(parkingLot.methods.find((m) => m.text.startsWith('count'))).toMatchObject({
      static: true,
      symbol: '+',
    });
    expect(box('parking.Vehicle').methods[0]).toMatchObject({
      abstract: true,
      text: 'size(): Size',
    });
    expect(box('parking.Vehicle').fields[0]).toMatchObject({ symbol: '#', text: 'plate: String' });
  });

  it('shortens qualified names inside type text', () => {
    expect(shortType('java.util.Map<java.lang.String, parking.Spot[]>')).toBe(
      'Map<String, Spot[]>',
    );
    expect(shortType('int')).toBe('int');
  });

  it('sizes grow with content and shrink when collapsed', () => {
    const b = box('parking.ParkingLot');
    const open = boxSize(b, false);
    const closed = boxSize(b, true);
    expect(open.height).toBeGreaterThan(closed.height);
    expect(open.width).toBe(closed.width);
    expect(open.width).toBeGreaterThanOrEqual(160);
    expect(open.width).toBeLessThanOrEqual(340);
  });
});

describe('view filters', () => {
  it('all relations by default; dependencies can be hidden', () => {
    expect(new Set(buildView(all).lines.map((l) => l.kind))).toEqual(new Set(RELATION_KINDS));
    const noDeps = buildView(all, { hideDependencies: true, pkg: undefined });
    expect(noDeps.lines.some((l) => l.kind === 'dependency')).toBe(false);
    expect(noDeps.boxes).toHaveLength(9);
  });

  it('one package: only its types and the lines between them', () => {
    const v = buildView(all, { hideDependencies: false, pkg: 'parking.pricing' });
    expect(v.packages).toEqual(['parking', 'parking.pricing']);
    expect(v.boxes.map((b) => b.name).sort()).toEqual(['FeeStrategy', 'HourlyFee']);
    expect(v.lines.map((l) => l.kind)).toEqual(['realization']);
  });
});

describe('code ⇄ diagram lookups', () => {
  it('finds the type and member around the cursor', () => {
    // ParkingLot.java: line 8 = `private final List<ParkingSpot> spots`, 18 = inside park().
    expect(findAtCursor(lot, 'parking/ParkingLot.java', 8)).toEqual({
      fqn: 'parking.ParkingLot',
      memberId: 'f:spots',
    });
    expect(findAtCursor(lot, 'parking/ParkingLot.java', 18)).toEqual({
      fqn: 'parking.ParkingLot',
      memberId: 'm:1',
    });
    expect(findAtCursor(lot, 'parking/ParkingLot.java', 1)).toBeUndefined();
    expect(findAtCursor(lot, 'parking/ParkingLot.java', 6)?.memberId).toBeUndefined();
  });

  it('a line leads to its field, or to the source type header', () => {
    const v = buildView(lot);
    const comp = v.lines.find((l) => l.kind === 'composition')!;
    expect(lineTarget(lot, comp)).toEqual({
      file: 'parking/ParkingLot.java',
      range: lot.types[0]!.fields[1]!.range,
    });
    const dep = v.lines.find((l) => l.kind === 'dependency')!;
    expect(lineTarget(lot, dep)?.range.endLine).toBe(lot.types[0]!.range.startLine);
  });
});

describe('UML notation', () => {
  it('each relationship kind has its line style and end shape', () => {
    expect(NOTATION.inheritance).toMatchObject({ dashed: false, end: 'triangle' });
    expect(NOTATION.realization).toMatchObject({ dashed: true, end: 'triangle' });
    expect(NOTATION.composition).toMatchObject({ dashed: false, start: 'diamond-filled' });
    expect(NOTATION.aggregation).toMatchObject({ dashed: false, start: 'diamond' });
    expect(NOTATION.association).toMatchObject({ dashed: false, end: 'arrow' });
    expect(NOTATION.dependency).toMatchObject({ dashed: true, end: 'arrow' });
    expect(NOTATION.composition.end).toBeUndefined();
  });

  it('floating ends sit on the box borders', () => {
    const a = { x: 0, y: 0, width: 100, height: 50 };
    const b = { x: 300, y: 0, width: 100, height: 50 };
    expect(borderPoint(a, { x: 350, y: 25 })).toEqual({ x: 100, y: 25 });
    expect(borderPoint(a, { x: 50, y: 500 })).toEqual({ x: 50, y: 50 });
    expect(floatingEnds(a, b)).toEqual({ source: { x: 100, y: 25 }, target: { x: 300, y: 25 } });
    const shifted = floatingEnds(a, b, 10);
    expect(shifted.source.y).toBeCloseTo(35);
    expect(shifted.target.y).toBeCloseTo(35);
  });

  it('parallel lines between the same boxes are spread apart', () => {
    const o = parallelOffsets([
      { id: 'a', from: 'X', to: 'Y' },
      { id: 'b', from: 'Y', to: 'X' },
      { id: 'c', from: 'X', to: 'Z' },
    ]);
    expect(o.c).toBe(0);
    expect(Math.abs(o.a!)).toBe(7);
    // b is drawn the other way round, so the same sign means the other side.
    expect(o.a).toBe(o.b);
  });
});

describe('elk layout', () => {
  const v = buildView(all);
  const overlaps = (positions: Record<string, { x: number; y: number }>) => {
    const rects = v.boxes
      .filter((b) => positions[b.fqn])
      .map((b) => ({ ...positions[b.fqn]!, ...boxSize(b, false) }));
    return rects.some((r, i) =>
      rects.some(
        (q, j) =>
          i < j &&
          r.x < q.x + q.width &&
          q.x < r.x + r.width &&
          r.y < q.y + q.height &&
          q.y < r.y + r.height,
      ),
    );
  };

  it('places every type without overlaps; supertypes above subtypes', async () => {
    const p = await elkPositions(v.boxes, v.lines);
    expect(Object.keys(p).sort()).toEqual(v.boxes.map((b) => b.fqn).sort());
    expect(overlaps(p)).toBe(false);
    expect(p['parking.Vehicle']!.y).toBeLessThan(p['parking.Car']!.y);
    expect(p['parking.pricing.FeeStrategy']!.y).toBeLessThan(p['parking.pricing.HourlyFee']!.y);
  });

  it('only new types move, and they go below what was already placed', async () => {
    const saved: DiagramLayout = {
      'parking.ParkingLot': { x: 500, y: 40 },
      'parking.Floor': { x: 900, y: 300, collapsed: true },
    };
    const p = await layoutNewTypes(v.boxes, v.lines, saved);
    expect(Object.keys(p)).not.toContain('parking.ParkingLot');
    expect(Object.keys(p)).toHaveLength(7);
    const bounds = placedBounds(v.boxes, saved)!;
    for (const pos of Object.values(p)) {
      expect(pos.y).toBeGreaterThanOrEqual(bounds.maxY + NEW_BLOCK_GAP);
      expect(pos.x).toBeGreaterThanOrEqual(bounds.minX);
    }
    expect(await layoutNewTypes(v.boxes, v.lines, { ...saved, ...p })).toEqual({});
  });
});

describe('review overlays (J14)', () => {
  it('counts findings per type with the worst severity', () => {
    expect(
      badgesFrom([
        { severity: 'info', types: ['a.A', 'a.B'] },
        { severity: 'error', types: ['a.A'] },
        { severity: 'warn', types: ['a.A', 'a.A'] },
      ]),
    ).toEqual({ 'a.A': { count: 3, severity: 'error' }, 'a.B': { count: 1, severity: 'info' } });
  });

  it('gives each role a tone by its order and lists only used roles', () => {
    const o = overlayFrom(
      'Strategy',
      ['Context', 'Strategy', 'ConcreteStrategy'],
      [
        { fqn: 'a.Impl', role: 'ConcreteStrategy' },
        { fqn: 'a.Ctx', role: 'Context' },
      ],
    );
    expect(o.roles).toEqual({
      'a.Impl': { role: 'ConcreteStrategy', tone: 2 },
      'a.Ctx': { role: 'Context', tone: 0 },
    });
    expect(o.legend).toEqual([
      { role: 'Context', tone: 0 },
      { role: 'ConcreteStrategy', tone: 2 },
    ]);
  });
});
