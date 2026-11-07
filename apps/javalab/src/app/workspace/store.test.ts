import { describe, expect, it } from 'vitest';
import { decodeWorkspace, type WorkspaceDeps } from '@/core';
import { activeBoard, canRedo, canUndo, createWorkspaceStore, TYPING_MERGE_MS } from './store';

function setup() {
  let n = 0;
  const deps: WorkspaceDeps = {
    newId: (k) => `${k}_${++n}`,
    now: () => '2026-11-06T00:00:00.000Z',
  };
  const d = decodeWorkspace(null, deps);
  let t = 0;
  const store = createWorkspaceStore(
    { data: d.data, activeBoardId: d.activeBoardId },
    deps,
    () => t,
  );
  const s = () => store.getState();
  const board = () => activeBoard(s());
  const content = (path: string) => board().files.find((f) => f.path === path)?.content;
  return { s, board, content, id: d.activeBoardId, tick: (ms: number) => (t += ms) };
}

describe('file commands', () => {
  it('adds a file with a package and class, refusing bad or duplicate paths', () => {
    const { s, id, content } = setup();
    expect(s().addFile(id, 'parking/Spot.java')).toEqual({ ok: true });
    expect(content('parking/Spot.java')).toBe('package parking;\n\npublic class Spot {\n}\n');
    expect(s().addFile(id, 'parking/Spot.java')).toEqual({
      ok: false,
      reason: 'A file "parking/Spot.java" already exists',
    });
    expect(s().addFile(id, 'Bad/X.java').ok).toBe(false);
  });

  it('renames the type and package with the file, moving breakpoints', () => {
    const { s, id, board, content } = setup();
    s().addFile(
      id,
      'parking/Spot.java',
      'package parking;\n\npublic class Spot {\n    Spot() {}\n}\n',
    );
    s().toggleBreakpoint(id, 'parking/Spot.java', 4);
    expect(s().renameFile(id, 'parking/Spot.java', 'parking/model/ParkingSpot.java')).toEqual({
      ok: true,
    });
    expect(content('parking/model/ParkingSpot.java')).toBe(
      'package parking.model;\n\npublic class ParkingSpot {\n    ParkingSpot() {}\n}\n',
    );
    expect(board().breakpoints).toEqual([{ file: 'parking/model/ParkingSpot.java', line: 4 }]);
    expect(s().renameFile(id, 'parking/model/ParkingSpot.java', 'Main.java').ok).toBe(false);
  });

  it('deletes a file and its breakpoints', () => {
    const { s, id, board } = setup();
    s().toggleBreakpoint(id, 'Main.java', 3);
    s().deleteFile(id, 'Main.java');
    expect(board().files).toEqual([]);
    expect(board().breakpoints).toEqual([]);
    expect(s().deleteFile(id, 'Main.java')).toEqual({
      ok: false,
      reason: 'No file "Main.java" in this board',
    });
  });

  it('formats a file as one undo step', () => {
    const { s, id, content } = setup();
    s().setFileContent(id, 'Main.java', 'class Main {\nint x;   \n}');
    s().formatFile(id, 'Main.java');
    expect(content('Main.java')).toBe('class Main {\n    int x;\n}\n');
    s().undo();
    expect(content('Main.java')).toBe('class Main {\nint x;   \n}');
  });
});

describe('undo history', () => {
  it('merges quick typing into one step, splits after a pause or another file', () => {
    const { s, id, content, tick } = setup();
    const start = content('Main.java')!;
    s().setFileContent(id, 'Main.java', 'a');
    tick(200);
    s().setFileContent(id, 'Main.java', 'ab');
    tick(TYPING_MERGE_MS + 1);
    s().setFileContent(id, 'Main.java', 'abc');
    expect(s().history[id]!.past).toHaveLength(2);
    s().undo();
    expect(content('Main.java')).toBe('ab');
    s().undo();
    expect(content('Main.java')).toBe(start);
    expect(canUndo(s())).toBe(false);
    s().redo();
    expect(content('Main.java')).toBe('ab');
    expect(canRedo(s())).toBe(true);
  });

  it('undoes file add, rename and delete; breakpoints are not undo steps', () => {
    const { s, id, board } = setup();
    s().addFile(id, 'a/B.java');
    s().renameFile(id, 'a/B.java', 'a/C.java');
    s().toggleBreakpoint(id, 'a/C.java', 1);
    s().deleteFile(id, 'Main.java');
    const paths = () => board().files.map((f) => f.path);
    expect(paths()).toEqual(['a/C.java']);
    s().undo();
    expect(paths()).toEqual(['Main.java', 'a/C.java']);
    s().undo();
    expect(paths()).toEqual(['Main.java', 'a/B.java']);
    s().undo();
    expect(paths()).toEqual(['Main.java']);
    expect(s().undo()).toEqual({ ok: true }); // nothing left: no-op
  });

  it('keeps history per board', () => {
    const { s, id, content } = setup();
    s().setFileContent(id, 'Main.java', 'x');
    s().createBoard();
    expect(canUndo(s())).toBe(false);
    s().undo();
    s().selectBoard(id);
    expect(content('Main.java')).toBe('x');
  });
});

describe('diagram edits (J07)', () => {
  it('each edit is one undo step across every file it touches; refusals change nothing', () => {
    const { s, id, board, content } = setup();
    s().addFile(id, 'shop/Order.java', 'package shop;\n\npublic class Order {\n}\n');
    const before = board();
    expect(
      s().editFromDiagram(id, {
        op: 'add-type',
        kind: 'interface',
        name: 'Payment',
        pkg: 'shop.pay',
      }),
    ).toEqual({ ok: true });
    expect(content('shop/pay/Payment.java')).toBe(
      'package shop.pay;\n\npublic interface Payment {\n}\n',
    );
    expect(
      s().editFromDiagram(id, {
        op: 'add-relation',
        from: 'shop.Order',
        to: 'shop.pay.Payment',
        kind: 'aggregation',
      }),
    ).toEqual({ ok: true });
    expect(content('shop/Order.java')).toContain('import shop.pay.Payment;');
    expect(content('shop/Order.java')).toContain('public void setPayment(Payment payment)');
    expect(s().history[id]!.past.at(-1)!.label).toBe('Order aggregation Payment (payment)');

    const data = s().data;
    const r = s().editFromDiagram(id, {
      op: 'add-relation',
      from: 'shop.Order',
      to: 'shop.pay.Payment',
      kind: 'inheritance',
    });
    expect(r).toEqual({
      ok: false,
      reason: 'Payment is an interface: draw a realization (implements) instead',
    });
    expect(s().data).toBe(data);
    expect(
      s().editFromDiagram('nope', { op: 'add-type', kind: 'class', name: 'X', pkg: '' }).ok,
    ).toBe(false);

    s().undo(id);
    expect(content('shop/Order.java')).toBe('package shop;\n\npublic class Order {\n}\n');
    s().undo(id);
    expect(content('shop/pay/Payment.java')).toBeUndefined();
    expect(board().files).toEqual(before.files);
    expect(canRedo(s())).toBe(true);
    s().redo(id);
    expect(content('shop/pay/Payment.java')).toBeDefined();
    expect(canUndo(s())).toBe(true);
  });
});

describe('modes and practice boards (J20)', () => {
  it('starts a practice board, guards mode switches, loads the next item', () => {
    const { s, id, board } = setup();
    expect(s().setMode(id, 'debug')).toEqual({
      ok: false,
      reason: 'This board has nothing to practise in debug mode',
    });
    expect(s().setMode(id, 'interview').ok).toBe(false);
    const files = [{ path: 'p/A.java', content: 'package p;\nclass A {}\n' }];
    expect(
      s().startPractice({ name: 'Debug: A', mode: 'debug', kind: 'debug', id: 'debug.a', files }),
    ).toEqual({ ok: true });
    expect(board()).toMatchObject({
      name: 'Debug: A',
      mode: 'debug',
      files,
      practice: { kind: 'debug', id: 'debug.a', answers: {}, hints: 0 },
    });
    const practiceBoard = board().id;
    expect(practiceBoard).not.toBe(id);
    expect(s().setMode(practiceBoard, 'sandbox')).toEqual({ ok: true });
    expect(s().setMode(practiceBoard, 'debug')).toEqual({ ok: true });
    expect(s().setMode(practiceBoard, 'learn').ok).toBe(false);

    s().updatePractice(practiceBoard, (p) => ({ ...p, hints: 2 }));
    s().setFileContent(practiceBoard, 'p/A.java', 'package p;\nclass A { int x; }\n');
    expect(canUndo(s())).toBe(true);
    const next = [{ path: 'q/B.java', content: 'package q;\nclass B {}\n' }];
    s().loadPractice(practiceBoard, {
      name: 'Debug: B',
      kind: 'debug',
      id: 'debug.b',
      files: next,
    });
    expect(board()).toMatchObject({
      name: 'Debug: B',
      files: next,
      practice: { id: 'debug.b', hints: 0 },
    });
    expect(canUndo(s())).toBe(false);
    expect(s().updatePractice(id, (p) => p).ok).toBe(false);
  });
});
