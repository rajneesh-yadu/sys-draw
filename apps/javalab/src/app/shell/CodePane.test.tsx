/** J-F1 acceptance: a 5-file project, rename a class, errors stay until every reference is fixed. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { decodeWorkspace, type WorkspaceDeps } from '@/core';
import {
  BoardModelProvider,
  createWorkspaceStore,
  WorkspaceContext,
  activeBoard,
} from '../workspace';
import { CodePane } from './CodePane';

const PROJECT = {
  'parking/ParkingLot.java':
    'package parking;\n\nimport java.util.List;\n\npublic class ParkingLot {\n    private List<Floor> floors;\n\n    public Ticket park(Vehicle v) {\n        Spot spot = floors.get(0).freeSpot();\n        return new Ticket(v, spot);\n    }\n}\n',
  'parking/Floor.java':
    'package parking;\n\nimport java.util.ArrayList;\nimport java.util.List;\n\npublic class Floor {\n    private final List<Spot> spots = new ArrayList<>();\n\n    Spot freeSpot() {\n        return spots.get(0);\n    }\n}\n',
  'parking/Spot.java':
    'package parking;\n\npublic class Spot {\n    private boolean free = true;\n}\n',
  'parking/Ticket.java':
    'package parking;\n\npublic record Ticket(Vehicle vehicle, Spot spot) {\n}\n',
  'parking/Vehicle.java':
    'package parking;\n\npublic abstract class Vehicle {\n    String plate;\n}\n',
};

function renderPane(step: { file: string; line: number } | null = null) {
  let n = 0;
  const deps: WorkspaceDeps = {
    newId: (k) => `${k}_${++n}`,
    now: () => '2026-11-06T00:00:00.000Z',
  };
  const d = decodeWorkspace(null, deps);
  const store = createWorkspaceStore({ data: d.data, activeBoardId: d.activeBoardId }, deps);
  const s = store.getState();
  for (const [path, content] of Object.entries(PROJECT)) s.addFile(d.activeBoardId, path, content);
  s.deleteFile(d.activeBoardId, 'Main.java');
  const errors: string[] = [];
  const ui = render(
    <WorkspaceContext.Provider value={store}>
      <BoardModelProvider>
        <CodePane theme="light" onError={(m) => errors.push(m)} currentStep={step} />
      </BoardModelProvider>
    </WorkspaceContext.Provider>,
  );
  return { store, errors, ui, board: () => activeBoard(store.getState()) };
}

const status = () => screen.getByTestId('editor-status').textContent;
const source = async (path: string) =>
  (await screen.findByLabelText(`Source of ${path}`)) as HTMLTextAreaElement;

describe('CodePane (J-F1)', () => {
  it('rename a class: errors show until all references are fixed', async () => {
    const { board, errors } = renderPane();
    await source('parking/ParkingLot.java');
    expect(status()).toContain('No errors');
    const tree = screen.getByRole('tree', { name: 'Board files' });
    expect(within(tree).getByRole('treeitem', { name: 'package parking' })).toBeInTheDocument();

    fireEvent.click(within(tree).getByRole('button', { name: 'Rename parking/Spot.java' }));
    const input = screen.getByRole('textbox', { name: 'Rename parking/Spot.java' });
    fireEvent.change(input, { target: { value: 'ParkingSpot' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(board().files.find((f) => f.path === 'parking/ParkingSpot.java')?.content).toContain(
      'public class ParkingSpot {',
    );
    expect(status()).toContain('4 errors on this board');
    expect(
      within(tree).getByRole('treeitem', { name: 'parking/Floor.java' }).textContent,
    ).toContain('2');

    // Fix the references one file at a time.
    for (const path of ['parking/Floor.java', 'parking/ParkingLot.java', 'parking/Ticket.java']) {
      fireEvent.click(within(tree).getByRole('button', { name: path.split('/')[1]! }));
      const ta = await source(path);
      fireEvent.change(ta, { target: { value: ta.value.replace(/\bSpot\b/g, 'ParkingSpot') } });
      if (path !== 'parking/Ticket.java') expect(status()).not.toContain('No errors');
    }
    expect(status()).toContain('No errors');
    expect(errors).toEqual([]);
  });

  it('shows markers on the open file, and undo restores a deleted file', async () => {
    const { store, board } = renderPane();
    const tree = screen.getByRole('tree', { name: 'Board files' });
    fireEvent.click(within(tree).getByRole('button', { name: 'Delete parking/Vehicle.java' }));
    fireEvent.click(within(tree).getByRole('button', { name: 'Ticket.java' }));
    const ta = await source('parking/Ticket.java');
    expect(JSON.parse(ta.dataset.markers!)).toEqual([
      expect.objectContaining({ message: 'cannot find symbol: class Vehicle', startLineNumber: 3 }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(board().files.map((f) => f.path)).toContain('parking/Vehicle.java');
    await waitFor(() => expect(status()).toContain('No errors'));
    expect(store.getState().history[board().id]!.future).toHaveLength(1);
  });

  it('adds files into packages, formats on save and toggles breakpoints', async () => {
    const { board } = renderPane();
    const tree = screen.getByRole('tree', { name: 'Board files' });
    fireEvent.click(within(tree).getByRole('button', { name: 'New file in parking' }));
    const input = screen.getByRole('textbox', { name: 'New file name' });
    fireEvent.change(input, { target: { value: 'Gate' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const ta = await source('parking/Gate.java');
    expect(screen.getByRole('tab', { name: 'Gate.java', selected: true })).toBeInTheDocument();

    fireEvent.change(ta, { target: { value: 'package parking;\nclass Gate {\nint n;\n}' } });
    fireEvent.keyDown(ta, { key: 's', metaKey: true });
    expect(board().files.find((f) => f.path === 'parking/Gate.java')?.content).toBe(
      'package parking;\nclass Gate {\n    int n;\n}\n',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Gutter line 1' }));
    expect(board().breakpoints).toEqual([{ file: 'parking/Gate.java', line: 1 }]);
    await waitFor(async () =>
      expect(JSON.parse((await source('parking/Gate.java')).dataset.decorations!)).toEqual([
        { line: 1, kind: 'breakpoint' },
      ]),
    );
  });

  it('opens and highlights the current step file (player API)', async () => {
    renderPane({ file: 'parking/Ticket.java', line: 3 });
    const ta = await source('parking/Ticket.java');
    expect(JSON.parse(ta.dataset.decorations!)).toEqual([{ line: 3, kind: 'current-line' }]);
    await act(async () => {});
  });
});
