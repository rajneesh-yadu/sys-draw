/**
 * J06 done-when: the parking-lot fixture renders in the shell's diagram pane, the layout survives
 * a reload, and code ⇄ diagram selection works through the real panes and stores.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryAdapter } from '@repo/platform';
import { fixtures } from '@/core';
import {
  activeBoard,
  BoardModelProvider,
  CodeLinksContext,
  createCodeLinksStore,
  openWorkspace,
  WorkspaceContext,
  type WorkspaceStore,
} from '../workspace';
import { CodePane } from './CodePane';
import { DiagramPane } from './DiagramPane';

function renderCentre(store: WorkspaceStore) {
  return render(
    <WorkspaceContext.Provider value={store}>
      <CodeLinksContext.Provider value={createCodeLinksStore()}>
        <BoardModelProvider>
          <div style={{ display: 'grid', width: 1200, height: 700 }}>
            <CodePane theme="light" onError={(m) => console.error(m)} />
            <DiagramPane theme="light" />
          </div>
        </BoardModelProvider>
      </CodeLinksContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

async function parkingLotWorkspace() {
  const adapter = createMemoryAdapter();
  const ws = await openWorkspace(adapter, { delayMs: 10_000 });
  const s = ws.store.getState();
  const id = s.activeBoardId;
  for (const f of fixtures.parkingLotFiles) s.addFile(id, f.path, f.content);
  s.deleteFile(id, 'Main.java');
  return { adapter, ws, id };
}

const transform = (fqn: string) =>
  (screen.getByTestId(`uml-box-${fqn}`).closest('.react-flow__node') as HTMLElement).style
    .transform;

describe('DiagramPane (J06)', () => {
  it('parking lot: auto-laid out, moved, and the layout survives a reload', async () => {
    const { adapter, ws, id } = await parkingLotWorkspace();
    const ui = renderCentre(ws.store);

    // Fresh board: elk places the three types and the positions are saved with the board.
    await waitFor(() => expect(Object.keys(ws.store.getState().data.layouts[id]!)).toHaveLength(3));
    expect(screen.getAllByTestId(/^uml-box-/)).toHaveLength(3);
    expect(screen.getAllByTestId('uml-edge-composition')).toHaveLength(1);
    expect(screen.getAllByTestId('uml-edge-aggregation')).toHaveLength(1);
    expect(screen.getAllByTestId('uml-edge-dependency')).toHaveLength(1);

    // What a drag-stop and a collapse write (React Flow drags need a real browser).
    const r = ws.store.getState().updateLayout(id, {
      'parking.ParkingLot': { x: 400, y: 250 },
      'parking.Vehicle': {
        ...ws.store.getState().data.layouts[id]!['parking.Vehicle']!,
        collapsed: true,
      },
    });
    expect(r).toEqual({ ok: true });
    await waitFor(() => expect(transform('parking.ParkingLot')).toBe('translate(400px,250px)'));
    const saved = ws.store.getState().data.layouts[id]!;
    await ws.autosave.stop();
    ui.unmount();

    const again = await openWorkspace(adapter, { delayMs: 10_000 });
    expect(activeBoard(again.store.getState()).id).toBe(id);
    expect(again.store.getState().data.layouts[id]).toEqual(saved);
    const before = again.store.getState().data;
    renderCentre(again.store);
    await screen.findByTestId('uml-box-parking.ParkingLot');
    expect(transform('parking.ParkingLot')).toBe('translate(400px,250px)');
    const spot = saved['parking.ParkingSpot']!;
    expect(transform('parking.ParkingSpot')).toBe(`translate(${spot.x}px,${spot.y}px)`);
    expect(within(screen.getByTestId('uml-box-parking.Vehicle')).queryByRole('list')).toBeNull();
    // Everything was placed already: opening the board writes nothing.
    expect(again.store.getState().data).toBe(before);
    await again.autosave.stop();
  });

  it('unchanged layout entries do not touch the workspace', async () => {
    const { ws, id } = await parkingLotWorkspace();
    ws.store.getState().updateLayout(id, { 'parking.ParkingLot': { x: 1, y: 2 } });
    const data = ws.store.getState().data;
    ws.store
      .getState()
      .updateLayout(id, { 'parking.ParkingLot': { x: 1, y: 2, collapsed: false } });
    expect(ws.store.getState().data).toBe(data);
    expect(ws.store.getState().updateLayout('nope', {}).ok).toBe(false);
    await ws.autosave.stop();
  });

  it('diagram click selects code; the code cursor highlights the diagram', async () => {
    const { ws, id } = await parkingLotWorkspace();
    ws.store.getState().updateLayout(id, fixtures.parkingLotLayout);
    renderCentre(ws.store);
    const spotBox = await screen.findByTestId('uml-box-parking.ParkingSpot');

    // Click `isFree()` in ParkingSpot: the editor opens ParkingSpot.java and selects the method.
    fireEvent.click(within(spotBox).getByTestId('uml-member-m:1'));
    const src = (await screen.findByLabelText(
      'Source of parking/ParkingSpot.java',
    )) as HTMLTextAreaElement;
    expect(JSON.parse(src.dataset.select!)).toMatchObject({ startLine: 11, endLine: 13 });

    // Caret on line 16 (inside assign) → that member and its box light up.
    src.setSelectionRange(
      src.value.split('\n').slice(0, 15).join('\n').length + 3,
      src.value.length,
    );
    fireEvent.select(src);
    await waitFor(() =>
      expect(within(spotBox).getByTestId('uml-member-m:2')).toHaveAttribute('data-active', 'true'),
    );
    expect(spotBox).toHaveAttribute('data-highlight', 'true');
    expect(screen.getByTestId('uml-box-parking.ParkingLot')).not.toHaveAttribute('data-highlight');
    await ws.autosave.stop();
  });
});
