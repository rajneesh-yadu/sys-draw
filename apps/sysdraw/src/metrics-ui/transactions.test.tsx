import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  BoardStoreProvider,
  createAppStores,
  createSimulationStore,
  SimulationStoreProvider,
  type SimResult,
  type TransactionTimeline,
  type TxnRun,
  type TxnSpan,
} from '@/store';
import { MetricsDrawer } from './MetricsDrawer';
import {
  axisEnd,
  axisTicks,
  laneRows,
  niceStep,
  runLabel,
  spansInOrder,
  withSagaFailure,
} from './transactions';

const STEPS = ['Orders', 'Inventory', 'Shipping', 'Payments'];
const lane = (i: number) => `node_s${i}`;

/** A 4-step orchestrated saga, 10 ms per step, as the engine would return it. */
function saga(sagaId = 'node_saga', selectedRun = 0, eventId?: string): TransactionTimeline {
  const runs: TxnRun[] = [];
  for (let fail = 0; fail <= 4; fail++) {
    const spans: TxnSpan[] = [];
    let t = 0;
    const last = fail === 0 ? 4 : fail;
    for (let i = 1; i <= last; i++, t += 10)
      spans.push({
        id: `f${i}`,
        lane: lane(i),
        kind: i === fail ? 'failed-step' : 'step',
        label: i === fail ? `Step ${i} ${STEPS[i - 1]} fails` : `Step ${i} ${STEPS[i - 1]}`,
        startMs: t,
        endMs: t + 10,
        step: i,
        explain: `network 1 ms + call 9 ms = 10 ms`,
      });
    for (let i = fail - 1; i >= 1; i--, t += 10)
      spans.push({
        id: `c${i}`,
        lane: lane(i),
        kind: 'compensation',
        label: `Undo step ${i} ${STEPS[i - 1]}`,
        startMs: t,
        endMs: t + 10,
        step: i,
        explain: 'Compensation = one more call',
      });
    runs.push({
      ...(fail > 0 ? { failedStep: fail } : {}),
      outcome: fail > 0 ? 'compensated' : 'committed',
      doneMs: t,
      settledMs: t,
      spans,
    });
  }
  return {
    id: `flow_f:${sagaId}`,
    flowId: 'flow_f',
    flowName: 'Place order',
    sagaNodeId: sagaId,
    style: 'orchestrated',
    steps: 4,
    lanes: [
      { nodeId: sagaId, label: 'Order saga' },
      ...STEPS.map((s, i) => ({ nodeId: lane(i + 1), label: s })),
    ],
    runs,
    selectedRun,
    ...(eventId ? { eventId } : {}),
    notes: ['A note'],
  };
}

const result = (t: TransactionTimeline): SimResult => ({
  perNode: {},
  perEdge: {},
  perFlow: {},
  system: { rps: 0, availability: 1, costPerMonth: 0, bottlenecks: [] },
  findings: [],
  transactions: [t],
});

describe('transaction helpers', () => {
  it('nice axis: 1/2/5 steps, rounded end', () => {
    expect(niceStep(40)).toBe(10);
    expect(niceStep(73)).toBe(20);
    expect(axisTicks(40)).toEqual([0, 10, 20, 30, 40]);
    expect(axisEnd(saga().runs[4]!)).toBe(80); // 70 ms, ticks of 20
  });

  it('lanes keep the saga order and place spans in %', () => {
    const t = saga();
    const rows = laneRows(t, t.runs[0]!, 40);
    expect(rows.map((r) => r.label)).toEqual(STEPS); // the saga lane has no spans here
    expect(rows[1]!.spans[0]).toMatchObject({ leftPct: 25, widthPct: 25 });
  });

  it('labels runs and lists spans in time order', () => {
    const t = saga();
    expect(runLabel(t, 0)).toBe('All steps succeed');
    expect(runLabel(t, 4)).toBe('Step 4 (Payments) fails');
    expect(spansInOrder(t.runs[4]!).map((s) => s.id)).toEqual([
      'f1',
      'f2',
      'f3',
      'f4',
      'c3',
      'c2',
      'c1',
    ]);
  });

  it('sets, moves and removes the saga failure event', () => {
    const one = withSagaFailure([], 'node_saga', 4, () => 'evt_a');
    expect(one).toEqual([
      { id: 'evt_a', kind: 'sagaStepFailure', atSec: 0, nodeId: 'node_saga', step: 4 },
    ]);
    const moved = withSagaFailure(one, 'node_saga', 2, () => 'evt_b');
    expect(moved).toEqual([{ ...one[0], step: 2 }]);
    expect(withSagaFailure(moved, 'node_saga', 0)).toEqual([]);
  });
});

describe('TransactionsPanel', () => {
  function setup(t: TransactionTimeline) {
    const { boardStore: board } = createAppStores();
    const sim = createSimulationStore();
    render(
      <BoardStoreProvider store={board}>
        <SimulationStoreProvider store={sim}>
          <MetricsDrawer />
        </SimulationStoreProvider>
      </BoardStoreProvider>,
    );
    act(() => void sim.getState().finish(sim.getState().start(), 'b', result(t)));
    return { board, sim, panel: screen.getByTestId('transactions-panel') };
  }

  it('failing payment shows the 3 compensations in order, and saves it as a chaos event', () => {
    const { board, panel } = setup(saga());
    expect(within(panel).getByTestId('txn-summary')).toHaveTextContent('All 4 steps succeed');
    fireEvent.change(within(panel).getByLabelText('What happens'), { target: { value: '4' } });
    expect(within(panel).getByTestId('txn-summary')).toHaveTextContent('3 compensation(s)');
    const timeline = within(panel).getByRole('group', { name: 'Transaction timeline' });
    const comps = within(timeline)
      .getAllByRole('button')
      .filter((b) => b.dataset.kind === 'compensation')
      .sort((a, b) => parseFloat(a.style.left) - parseFloat(b.style.left))
      .map((b) => b.textContent);
    expect(comps).toEqual(['Undo step 3 Shipping', 'Undo step 2 Inventory', 'Undo step 1 Orders']);
    fireEvent.click(within(timeline).getByRole('button', { name: /Step 4 Payments fails/ }));
    expect(within(panel).getByTestId('txn-formula')).toHaveTextContent('network 1 ms');
    fireEvent.click(within(panel).getByRole('button', { name: 'Add chaos event: fail step 4' }));
    expect(board.getState().doc.scenario.events).toMatchObject([
      { kind: 'sagaStepFailure', nodeId: 'node_saga', step: 4 },
    ]);
  });

  it('opens on the run the chaos event picked, and can remove it', () => {
    const { board, panel } = setup(saga('node_saga', 4, 'evt_x'));
    act(
      () =>
        void board.getState().dispatch({
          type: 'updateScenario',
          patch: {
            events: [
              { id: 'evt_x', kind: 'sagaStepFailure', atSec: 0, nodeId: 'node_saga', step: 4 },
            ],
          },
        }),
    );
    expect(within(panel).getByTestId('txn-summary')).toHaveTextContent('Step 4 fails');
    fireEvent.click(within(panel).getByRole('button', { name: 'Remove chaos event' }));
    expect(board.getState().doc.scenario.events).toEqual([]);
  });

  it('is hidden when the result has no transactions', () => {
    const { boardStore: board } = createAppStores();
    const sim = createSimulationStore();
    render(
      <BoardStoreProvider store={board}>
        <SimulationStoreProvider store={sim}>
          <MetricsDrawer />
        </SimulationStoreProvider>
      </BoardStoreProvider>,
    );
    expect(screen.queryByTestId('transactions-panel')).toBeNull();
  });
});
