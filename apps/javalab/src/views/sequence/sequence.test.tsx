/**
 * J11 sequence view. J-F5: the parking-lot reference solution's "park car" run draws
 * Client → ParkingLot → Floor → ParkingSpot calls in order (trace recorded by the J09 runner).
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TraceSchema, type Frame, type HeapObject, type Step, type Trace } from '@/core';
import { TracePlayer } from '@/trace';
import { usePlayer } from '../use-player';
import { parkingLotTrace } from './fixtures';
import {
  buildSequence,
  messageAt,
  SequenceView,
  SEQUENCE_WINDOW,
  type SequenceModel,
} from './index';

const golden: Record<string, unknown> = import.meta.glob(
  '../../../../../runner/src/test/resources/golden/parking-npe/trace.json',
  { eager: true, import: 'default' },
);
const npeTrace = TraceSchema.parse(Object.values(golden)[0]);

const calls = (m: SequenceModel) =>
  m.messages.filter((x) => x.kind === 'call' || x.kind === 'create');
const cls = (m: SequenceModel, id: string) => m.lifelines.find((l) => l.id === id)?.cls;
const arrow = (m: SequenceModel, row: number) => {
  const x = m.messages[row]!;
  return `${cls(m, x.from) ?? '?'} -${x.kind}-> ${cls(m, x.to)}: ${x.label}`;
};

describe('sequence model on the parking-lot reference solution', () => {
  const m = buildSequence(parkingLotTrace);

  it('has one lifeline per object, the client first, in order of first sight', () => {
    expect(m.lifelines.map((l) => `${l.cls}${l.ref ? ` ${l.ref}` : ''}`)).toEqual([
      'Client',
      'ParkingLot @2',
      'Floor @4',
      'ParkingSpot @7',
      'ParkingSpot @8',
      'Car @9',
      'Ticket @12',
      'Truck @13',
    ]);
    expect(m.lifelines[0]).toMatchObject({ client: true, kind: 'class' });
    expect(m.lifelines.every((l) => l.user)).toBe(true);
  });

  it('J-F5: "park car" calls Client → ParkingLot → Floor → ParkingSpot in order', () => {
    const park = m.messages.findIndex((x) => x.kind === 'call' && x.label === 'park(Car @9)');
    expect(park).toBeGreaterThan(0);
    const chain = calls(m)
      .filter(
        (x) =>
          x.row >= park && x.row < m.messages.findIndex((y) => y.label === 'new Truck("KA-09")'),
      )
      .map((x) => arrow(m, x.row));
    expect(chain).toEqual([
      'Client -call-> ParkingLot: park(Car @9)',
      'ParkingLot -call-> Floor: park(Car @9)',
      'Floor -call-> ParkingSpot: canFit(Car @9)',
      'ParkingSpot -call-> Car: size()',
      'Floor -call-> ParkingSpot: canFit(Car @9)',
      'ParkingSpot -call-> Car: size()',
      'Floor -call-> ParkingSpot: assign(Car @9)',
      'ParkingLot -call-> Car: plate()',
      'ParkingLot -call-> ParkingSpot: number()',
      'ParkingLot -create-> Ticket: new Ticket("KA-01", 102)',
      'Client -call-> Ticket: plate()',
      'Client -call-> Ticket: spot()',
    ]);
    // Floor's canFit goes to spot @7 first, then @8, and assign goes to @8.
    const toSpots = calls(m)
      .filter((x) => x.row > park && x.from === '@4')
      .slice(0, 3)
      .map((x) => x.to);
    expect(toSpots).toEqual(['@7', '@8', '@8']);
  });

  it('pairs returns with their calls and shows the values', () => {
    const returns = m.messages.filter((x) => x.kind === 'return');
    const canFit = returns.filter((x) => x.detail.startsWith('canFit'));
    expect(canFit.slice(0, 2).map((x) => x.label)).toEqual(['false', 'true']);
    const lotPark = returns.find(
      (x) => x.from === '@2' && m.messages[x.callRow!]!.label === 'park(Car @9)',
    )!;
    expect(lotPark).toMatchObject({ to: 'class:parking.Client', label: 'Ticket @12' });
    expect(returns.find((x) => x.detail.startsWith('plate'))!.label).toBe('"KA-01"');
    // void methods return with an empty label; constructors draw no return arrow
    expect(returns.find((x) => x.detail === 'assign returns')!.label).toBe('');
    expect(returns.some((x) => x.detail.startsWith('<init>'))).toBe(false);
  });

  it('draws constructors as «create» messages and super(...) as a self-call', () => {
    expect(arrow(m, calls(m).find((x) => x.to === '@4')!.row)).toBe(
      'Client -create-> Floor: new Floor(1, [1, 2])',
    );
    const sup = m.messages.find((x) => x.label === 'super("KA-01")')!;
    expect(sup).toMatchObject({ kind: 'call', self: true, from: '@9', to: '@9' });
    expect(m.lifelines.find((l) => l.id === '@4')!.createdRow).toBe(
      calls(m).find((x) => x.to === '@4')!.row,
    );
    // nested activations on the same object stack up
    const carActs = m.activations.filter((a) => a.lifeline === '@9');
    expect(carActs.map((a) => a.level).slice(0, 2)).toEqual([0, 1]);
  });

  it('marks the refused truck in red: thrown in ParkingLot, caught in Client', () => {
    const ex = m.messages.find((x) => x.kind === 'exception')!;
    expect(ex).toMatchObject({ to: '@2', label: 'IllegalStateException', caught: true });
    expect(ex.stack).toEqual([
      'ParkingLot.park (ParkingLot.java:21)',
      'Client.main (Client.java:10)',
    ]);
    const thrown = m.messages.find((x) => x.kind === 'throw')!;
    expect(thrown).toMatchObject({
      from: '@2',
      to: 'class:parking.Client',
      label: 'throws IllegalStateException',
    });
    expect(m.messages[thrown.callRow!]!.label).toBe('park(Truck @13)');
    // nothing pretends the second park() returned normally
    expect(m.messages.filter((x) => x.kind === 'return' && x.callRow === thrown.callRow)).toEqual(
      [],
    );
  });

  it('every activation closes on or after it opens', () => {
    for (const a of m.activations) expect(a.to).toBeGreaterThanOrEqual(a.from);
    expect(m.threads).toEqual([{ id: 1, name: 'main' }]);
  });

  it('finds the message at a step', () => {
    expect(messageAt(m, 0)).toBe(-1);
    const park = m.messages.find((x) => x.label === 'park(Car @9)')!;
    expect(messageAt(m, park.step)).toBe(park.row);
    expect(messageAt(m, park.step + 1)).toBe(park.row);
    expect(messageAt(m, 1e9)).toBe(m.messages.length - 1);
  });
});

describe('sequence model on the runner golden traces', () => {
  it('shows an uncaught NullPointerException on the client', () => {
    const m = buildSequence(npeTrace);
    const ex = m.messages.find((x) => x.kind === 'exception')!;
    expect(ex).toMatchObject({
      from: 'class:parking.Main',
      label: 'NullPointerException',
      caught: false,
    });
    expect(m.messages.at(-1)).toBe(ex);
    // dynamic dispatch through the interface lands on the HourlyFee object
    expect(calls(m).map((x) => arrow(m, x.row))).toContain('Main -call-> HourlyFee: fee(2)');
  });
});

// ---------- synthetic traces ----------

const FILES = [
  { path: 'demo/Main.java', content: 'package demo;\npublic class Main {}\n' },
  { path: 'demo/Worker.java', content: 'package demo;\npublic class Worker {}\n' },
];
const f = (
  cls: string,
  method: string,
  line: number,
  thisRef?: string,
  locals: Frame['locals'] = [],
): Frame => (thisRef ? { cls, method, line, locals, thisRef } : { cls, method, line, locals });
const obj = (id: string, c: string): HeapObject => ({ id, cls: c, kind: 'object', fields: {} });
const main = (line: number) => f('demo.Main', 'main', line);

type StepIn = Omit<Step, 'i' | 'file'> & { file?: string };
function trace(steps: StepIn[], files = FILES): Trace {
  return TraceSchema.parse({
    version: 1,
    source: 'recorded',
    files,
    mainClass: 'demo.Main',
    steps: steps.map((s, i) => ({ file: 'demo/Main.java', ...s, i })),
    stdout: '',
    stderr: '',
    outcome: 'ok',
  });
}
const T1 = [{ id: 1, name: 'main', state: 'RUNNABLE' as const, holds: [] }];
const start = (heap: Record<string, HeapObject> = {}): StepIn => ({
  threadId: 1,
  line: 3,
  event: 'thread-start',
  snapshot: true,
  stacks: [{ threadId: 1, frames: [main(3)] }],
  threads: T1,
  heapChanges: heap,
});

describe('sequence model edge cases', () => {
  // main → list.sort(cmp) (JDK) → comparator lambda back in Main
  const jdk = trace([
    start({ '@2': obj('@2', 'java.util.ArrayList') }),
    { threadId: 1, line: 4, event: 'line' },
    {
      threadId: 1,
      line: 1,
      event: 'call',
      frames: [f('java.util.ArrayList', 'sort', 1, '@2'), main(4)],
    },
    {
      threadId: 1,
      line: 9,
      event: 'call',
      frames: [
        f('demo.Main', 'lambda$main$0', 9),
        f('java.util.ArrayList', 'sort', 1, '@2'),
        main(4),
      ],
    },
    { threadId: 1, line: 9, event: 'return', returnValue: { k: 'prim', type: 'int', v: -1 } },
    {
      threadId: 1,
      line: 1,
      event: 'return',
      frames: [f('java.util.ArrayList', 'sort', 1, '@2'), main(4)],
    },
    { threadId: 1, line: 5, event: 'line', frames: [main(5)] },
    { threadId: 1, line: 5, event: 'thread-end' },
  ]);

  it('collapses JDK frames: callbacks come from the nearest visible caller', () => {
    const m = buildSequence(jdk);
    expect(m.hiddenCalls).toBe(1);
    expect(m.lifelines.map((l) => l.id)).toEqual(['class:demo.Main']);
    expect(m.messages.map((x) => `${x.kind} ${x.label}`)).toEqual([
      'call λ in main()',
      'return -1',
    ]);
    expect(m.messages[0]!.self).toBe(true);
  });

  it('shows JDK lifelines when not collapsed', () => {
    const m = buildSequence(jdk, { collapseJdk: false });
    expect(m.hiddenCalls).toBe(0);
    expect(m.lifelines.map((l) => [l.cls, l.user])).toEqual([
      ['Main', true],
      ['ArrayList', false],
    ]);
    expect(m.messages.map((x) => `${x.from}>${x.to} ${x.kind}`)).toEqual([
      'class:demo.Main>@2 call',
      '@2>class:demo.Main call',
      'class:demo.Main>@2 return',
      '@2>class:demo.Main return',
    ]);
  });

  it('turns returns that follow an exception into throws arrows, until a line catches it', () => {
    const w = obj('@2', 'demo.Worker');
    const t = trace([
      start({ '@2': w }),
      {
        threadId: 1,
        line: 3,
        event: 'call',
        file: 'demo/Worker.java',
        frames: [f('demo.Worker', 'run', 3, '@2'), main(3)],
      },
      {
        threadId: 1,
        line: 7,
        event: 'call',
        file: 'demo/Worker.java',
        frames: [f('demo.Worker', 'check', 7, '@2'), f('demo.Worker', 'run', 3, '@2'), main(3)],
      },
      {
        threadId: 1,
        line: 7,
        event: 'exception',
        file: 'demo/Worker.java',
        note: 'IllegalArgumentException: bad — caught in main (line 5)',
      },
      {
        threadId: 1,
        line: 7,
        event: 'return',
        file: 'demo/Worker.java',
        returnValue: { k: 'prim', type: 'int', v: 0 },
      },
      {
        threadId: 1,
        line: 3,
        event: 'return',
        file: 'demo/Worker.java',
        frames: [f('demo.Worker', 'run', 3, '@2'), main(3)],
      },
      { threadId: 1, line: 5, event: 'line', frames: [main(5)] },
      {
        threadId: 1,
        line: 6,
        event: 'call',
        file: 'demo/Worker.java',
        frames: [f('demo.Worker', 'run', 3, '@2'), main(6)],
      },
      {
        threadId: 1,
        line: 3,
        event: 'return',
        file: 'demo/Worker.java',
        frames: [f('demo.Worker', 'run', 3, '@2'), main(6)],
      },
      { threadId: 1, line: 6, event: 'thread-end', frames: [main(6)] },
    ]);
    const m = buildSequence(t);
    expect(m.messages.map((x) => `${x.kind} ${x.label}`)).toEqual([
      'call run()',
      'call check()',
      'exception IllegalArgumentException',
      'throw throws IllegalArgumentException',
      'throw throws IllegalArgumentException',
      'call run()',
      'return ',
    ]);
    expect(m.messages[3]).toMatchObject({ self: true, from: '@2', to: '@2' });
    expect(m.messages[4]).toMatchObject({ from: '@2', to: 'class:demo.Main' });
  });

  it('starts other threads with a found message and lists the threads', () => {
    const r = obj('@2', 'demo.Worker');
    const threads = [...T1, { id: 2, name: 'worker-1', state: 'RUNNABLE' as const, holds: [] }];
    const t = trace([
      start({ '@2': r }),
      {
        threadId: 2,
        line: 3,
        event: 'thread-start',
        file: 'demo/Worker.java',
        threads,
        frames: [f('demo.Worker', 'run', 3, '@2')],
      },
      { threadId: 2, line: 3, event: 'return', file: 'demo/Worker.java' },
      { threadId: 2, line: 3, event: 'thread-end', file: 'demo/Worker.java', frames: [] },
      {
        threadId: 1,
        line: 4,
        event: 'call',
        file: 'demo/Worker.java',
        frames: [f('demo.Worker', 'run', 3, '@2'), main(4)],
      },
      { threadId: 1, line: 3, event: 'return', file: 'demo/Worker.java' },
      { threadId: 1, line: 4, event: 'thread-end', frames: [main(4)] },
    ]);
    const m = buildSequence(t);
    expect(m.messages[0]).toMatchObject({
      kind: 'start',
      from: '',
      to: '@2',
      label: 'worker-1: run()',
      threadId: 2,
    });
    expect(m.threads.map((x) => x.name)).toEqual(['main', 'worker-1']);
    expect(m.lifelines[0]).toMatchObject({ id: 'class:demo.Main', client: true });
  });

  it('builds 50,000 steps quickly', () => {
    const w = obj('@2', 'demo.Worker');
    const steps: StepIn[] = [start({ '@2': w })];
    while (steps.length < 50_000) {
      const n = steps.length;
      const inCall = [
        f('demo.Worker', 'tick', 3, '@2', [
          { name: 'n', type: 'int', value: { k: 'prim', type: 'int', v: n } },
        ]),
        main(4),
      ];
      if (n % 500 === 0) {
        steps.push({
          threadId: 1,
          line: 4,
          event: 'line',
          snapshot: true,
          stacks: [{ threadId: 1, frames: [main(4)] }],
          threads: T1,
          heapChanges: { '@2': w },
        });
      } else if (n % 2 === 1)
        steps.push({
          threadId: 1,
          line: 3,
          event: 'call',
          file: 'demo/Worker.java',
          frames: inCall,
        });
      else
        steps.push({
          threadId: 1,
          line: 3,
          event: 'return',
          file: 'demo/Worker.java',
          frames: inCall,
        });
    }
    const t = trace(steps);
    const t0 = performance.now();
    const m = buildSequence(t);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(m.messages.length).toBeGreaterThan(40_000);
  });
});

// ---------- view ----------

function Harness({ player }: { player: TracePlayer }) {
  const snap = usePlayer(player)!;
  return <SequenceView trace={player.trace} index={snap.index} onSeek={(i) => player.seek(i)} />;
}

describe('SequenceView', () => {
  it('draws lifelines and messages, marks the current one and fades the rest', () => {
    const player = new TracePlayer(parkingLotTrace);
    render(<Harness player={player} />);
    const heads = screen.getAllByTestId('sequence-lifeline');
    expect(heads.map((h) => h.getAttribute('data-cls')).slice(0, 4)).toEqual([
      'Client',
      'ParkingLot',
      'Floor',
      'ParkingSpot',
    ]);
    expect(within(heads[0]!).getByText('«client»')).toBeInTheDocument();
    // step 0: nothing called yet
    expect(document.querySelector('[data-current]')).toBeNull();
    const park = buildSequence(parkingLotTrace).messages.find((x) => x.label === 'park(Car @9)')!;
    act(() => player.seek(park.step + 2));
    const cur = document.querySelector('[data-current]')!;
    expect(cur.getAttribute('aria-label')).toContain('park(Car @9)');
    expect(screen.getByTestId('sequence-details')).toHaveTextContent(
      'ParkingLot.park(vehicle=Car @9)',
    );
    const msgs = screen.getAllByTestId('sequence-message');
    expect(msgs.at(-1)!.getAttribute('opacity')).toBe('0.45');
    expect(msgs[0]!.getAttribute('opacity')).toBe('1');
  });

  it('clicking an arrow jumps the player to its step', () => {
    const player = new TracePlayer(parkingLotTrace);
    render(<Harness player={player} />);
    const thrown = screen
      .getAllByTestId('sequence-message')
      .find((e) => e.getAttribute('data-kind') === 'throw')!;
    fireEvent.click(thrown);
    expect(player.getSnapshot().index).toBe(Number(thrown.getAttribute('data-step')));
    expect(thrown.getAttribute('data-current')).toBe('true');
    expect(screen.getByTestId('sequence-stack')).toHaveTextContent(
      'at ParkingLot.park (ParkingLot.java:21)',
    );
    // keyboard too
    const first = screen.getAllByTestId('sequence-message')[0]!;
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(player.getSnapshot().index).toBe(Number(first.getAttribute('data-step')));
  });

  it('collapse JDK calls toggles JDK lifelines', () => {
    const jdk = buildSequence(parkingLotTrace); // no JDK frames: no toggle
    expect(jdk.hiddenCalls).toBe(0);
    render(<SequenceView trace={parkingLotTrace} index={0} />);
    expect(screen.queryByLabelText(/Collapse JDK calls/)).toBeNull();
  });

  it('shows a window of messages for long traces', () => {
    const w = obj('@2', 'demo.Worker');
    const steps: StepIn[] = [start({ '@2': w })];
    for (let k = 0; k < 160; k++) {
      const fr = [f('demo.Worker', 'tick', 3, '@2'), main(4)];
      steps.push({ threadId: 1, line: 3, event: 'call', file: 'demo/Worker.java', frames: fr });
      steps.push({ threadId: 1, line: 3, event: 'return', file: 'demo/Worker.java' });
      steps.push({ threadId: 1, line: 4, event: 'line', frames: [main(4)] });
    }
    const t = trace(steps);
    render(<SequenceView trace={t} index={450} />);
    expect(screen.getAllByTestId('sequence-message')).toHaveLength(SEQUENCE_WINDOW);
    expect(screen.getByTestId('sequence-window')).toHaveTextContent('of 320');
    expect(document.querySelector('[data-current]')).not.toBeNull();
  });
});
