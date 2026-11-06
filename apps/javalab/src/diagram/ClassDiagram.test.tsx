/** The class diagram in the DOM: boxes, UML line ends, labels, clicks, highlight, filters. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fixtures, type CodeModel, type DiagramLayout } from '@/core';
import { parseProject } from '@/model';
import { ClassDiagram, type ClassDiagramProps } from './ClassDiagram';
import { allRelationsFiles } from './fixtures/all-relations';

function show(over: Partial<ClassDiagramProps> & { model: CodeModel }) {
  const onLayoutChange = vi.fn<(p: DiagramLayout) => void>();
  const onReveal = vi.fn<ClassDiagramProps['onReveal']>();
  const props: ClassDiagramProps = {
    layout: {},
    theme: 'light',
    onLayoutChange,
    onReveal,
    ...over,
  };
  const ui = render(
    <div style={{ width: 1000, height: 700 }}>
      <ClassDiagram {...props} />
    </div>,
  );
  const rerender = (p: Partial<ClassDiagramProps>) =>
    ui.rerender(
      <div style={{ width: 1000, height: 700 }}>
        <ClassDiagram {...props} {...p} />
      </div>,
    );
  return { onLayoutChange, onReveal, rerender };
}

const boxEl = (fqn: string) => screen.getByTestId(`uml-box-${fqn}`);
const nodeEl = (fqn: string) => boxEl(fqn).closest('.react-flow__node') as HTMLElement;
const edges = (kind: string) => screen.queryAllByTestId(`uml-edge-${kind}`);
const marker = (el: Element, end: 'start' | 'end') => el.getAttribute(`marker-${end}`) ?? '';

describe('ClassDiagram — parking-lot fixture', () => {
  const model = fixtures.parkingLotModel;
  const layout = fixtures.parkingLotLayout;

  it('renders boxes at their saved positions with UML compartments', () => {
    show({ model, layout });
    expect(nodeEl('parking.ParkingLot').style.transform).toBe('translate(0px,0px)');
    expect(nodeEl('parking.ParkingSpot').style.transform).toBe('translate(360px,0px)');

    const lot = boxEl('parking.ParkingLot');
    expect(within(lot).getByTestId('uml-name')).toHaveTextContent('ParkingLot');
    expect(within(lot).queryByTestId('uml-stereotype')).toBeNull();
    const fields = within(lot).getByRole('list', { name: 'ParkingLot fields' });
    expect(fields).toHaveTextContent('-name: String');
    expect(fields).toHaveTextContent('-spots: List<ParkingSpot>');
    const methods = within(lot).getByRole('list', { name: 'ParkingLot methods' });
    expect(
      within(methods)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      '+ParkingLot(name: String, spotCount: int)',
      '+park(vehicle: Vehicle): int',
      '+freeSpots(): int',
    ]);

    // Vehicle is a record and saved as collapsed: header only.
    const vehicle = boxEl('parking.Vehicle');
    expect(within(vehicle).getByTestId('uml-stereotype')).toHaveTextContent('«record»');
    expect(within(vehicle).queryByRole('list')).toBeNull();
    expect(within(vehicle).getByRole('button', { name: 'Expand Vehicle' })).toBeInTheDocument();

    expect(screen.getByTestId('uml-package-parking')).toHaveTextContent('parking');
  });

  it('draws composition, aggregation and dependency with their UML ends and multiplicities', () => {
    show({ model, layout });
    const [comp] = edges('composition');
    expect(comp).toBeDefined();
    expect(marker(comp!, 'start')).toMatch(/-diamond-filled\)$/);
    expect(marker(comp!, 'end')).toBe('');
    expect(comp!.getAttribute('stroke-dasharray')).toBeNull();

    const [agg] = edges('aggregation');
    expect(marker(agg!, 'start')).toMatch(/-diamond\)$/);

    const [dep] = edges('dependency');
    expect(marker(dep!, 'end')).toMatch(/-arrow\)$/);
    expect(dep!.getAttribute('stroke-dasharray')).not.toBeNull();

    expect(
      screen
        .getAllByTestId('uml-edge-label')
        .map((l) => l.textContent)
        .sort(),
    ).toEqual(['spots', 'vehicle']);
    expect(screen.getAllByTestId('uml-mult-from').map((l) => l.textContent)).toEqual(['1']);
    expect(
      screen
        .getAllByTestId('uml-mult-to')
        .map((l) => l.textContent)
        .sort(),
    ).toEqual(['0..*', '0..1']);
    // Every marker the lines use is defined.
    for (const e of [comp!, agg!, dep!]) {
      for (const end of ['start', 'end'] as const) {
        const id = /url\(#(.+)\)/.exec(marker(e, end))?.[1];
        if (id) expect(document.getElementById(id)?.tagName.toLowerCase()).toBe('marker');
      }
    }
  });

  it('click a box, a member or a line → reveal that code', () => {
    const { onReveal } = show({ model, layout });
    fireEvent.click(within(boxEl('parking.ParkingLot')).getByTestId('uml-member-f:spots'));
    expect(onReveal).toHaveBeenLastCalledWith({
      file: 'parking/ParkingLot.java',
      range: model.types[0]!.fields[1]!.range,
    });
    fireEvent.click(within(boxEl('parking.ParkingSpot')).getByTestId('uml-name'));
    expect(onReveal).toHaveBeenLastCalledWith({
      file: 'parking/ParkingSpot.java',
      range: expect.objectContaining({ startLine: 3, endLine: 3 }) as unknown,
    });
    const agg = edges('aggregation')[0]!.closest('.react-flow__edge')!;
    fireEvent.click(agg);
    expect(onReveal).toHaveBeenLastCalledWith({
      file: 'parking/ParkingSpot.java',
      range: model.types[1]!.fields[1]!.range,
    });
  });

  it('the code cursor highlights its type, member and lines', () => {
    const { rerender } = show({ model, layout });
    expect(boxEl('parking.ParkingLot')).not.toHaveAttribute('data-highlight');
    rerender({ cursor: { file: 'parking/ParkingLot.java', line: 18 } });
    expect(boxEl('parking.ParkingLot')).toHaveAttribute('data-highlight', 'true');
    expect(within(boxEl('parking.ParkingLot')).getByTestId('uml-member-m:1')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(boxEl('parking.ParkingSpot')).not.toHaveAttribute('data-highlight');
    expect(marker(edges('composition')[0]!, 'start')).toMatch(/-hl\)$/);
    expect(marker(edges('aggregation')[0]!, 'start')).not.toMatch(/-hl\)$/);
  });

  it('collapse and expand go to the saved layout', () => {
    const { onLayoutChange } = show({ model, layout });
    fireEvent.click(screen.getByRole('button', { name: 'Collapse ParkingLot' }));
    expect(onLayoutChange).toHaveBeenLastCalledWith({
      'parking.ParkingLot': { x: 0, y: 0, collapsed: true },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Expand Vehicle' }));
    expect(onLayoutChange).toHaveBeenLastCalledWith({
      'parking.Vehicle': { x: 720, y: 0, collapsed: false },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(onLayoutChange).toHaveBeenLastCalledWith({
      'parking.ParkingLot': { x: 0, y: 0, collapsed: true },
      'parking.ParkingSpot': { x: 360, y: 0, collapsed: true },
    });
  });
});

describe('ClassDiagram — all six relationships', () => {
  const model = parseProject(allRelationsFiles);

  it('auto-lays out a fresh board with elk and saves the positions', async () => {
    const { onLayoutChange, rerender } = show({ model });
    expect(screen.queryAllByTestId(/^uml-box-/)).toHaveLength(0);
    await waitFor(() => expect(onLayoutChange).toHaveBeenCalledTimes(1));
    const saved = onLayoutChange.mock.calls[0]![0];
    expect(Object.keys(saved).sort()).toEqual(model.types.map((t) => t.fqn).sort());
    rerender({ layout: saved });
    expect(screen.getAllByTestId(/^uml-box-/)).toHaveLength(9);
    expect(onLayoutChange).toHaveBeenCalledTimes(1);
  });

  it('auto-layout still saves under StrictMode (effects run twice in dev)', async () => {
    const onLayoutChange = vi.fn<(p: DiagramLayout) => void>();
    render(
      <StrictMode>
        <ClassDiagram
          model={model}
          layout={{}}
          theme="light"
          onLayoutChange={onLayoutChange}
          onReveal={() => {}}
        />
      </StrictMode>,
    );
    await waitFor(() => expect(onLayoutChange).toHaveBeenCalled());
  });

  it('every kind with its own line and end', async () => {
    const layout = await (async () => {
      const { onLayoutChange } = show({ model });
      await waitFor(() => expect(onLayoutChange).toHaveBeenCalled());
      return onLayoutChange.mock.calls[0]![0];
    })();
    document.body.innerHTML = '';
    show({ model, layout });
    const ends = (kind: string) => {
      const e = edges(kind)[0]!;
      const s = /-(triangle|arrow|diamond-filled|diamond)\)$/.exec(marker(e, 'start'))?.[1];
      const t = /-(triangle|arrow|diamond-filled|diamond)\)$/.exec(marker(e, 'end'))?.[1];
      return `${s ?? '-'} ${e.getAttribute('stroke-dasharray') ? 'dashed' : 'solid'} ${t ?? '-'}`;
    };
    expect(ends('inheritance')).toBe('- solid triangle');
    expect(ends('realization')).toBe('- dashed triangle');
    expect(ends('composition')).toBe('diamond-filled solid -');
    expect(ends('aggregation')).toBe('diamond solid -');
    expect(ends('association')).toBe('- solid arrow');
    expect(ends('dependency')).toBe('- dashed arrow');

    expect(within(boxEl('parking.pricing.FeeStrategy')).getByTestId('uml-name')).toHaveClass(
      'italic',
    );
    expect(within(boxEl('parking.Size')).getByTestId('uml-stereotype')).toHaveTextContent('«enum»');
    const count = within(boxEl('parking.ParkingLot')).getByTitle(/method static count/);
    expect(count.querySelector('[data-static]')).toHaveClass('underline');
    const size = within(boxEl('parking.Vehicle')).getByTitle(/method abstract size/);
    expect(size.querySelector('[data-abstract]')).toHaveClass('italic');
    expect(screen.getByTestId('uml-package-parking.pricing')).toBeInTheDocument();
  });

  it('filters: hide dependencies, show one package', async () => {
    const { onLayoutChange } = show({ model });
    await waitFor(() => expect(onLayoutChange).toHaveBeenCalled());
    document.body.innerHTML = '';
    show({ model, layout: onLayoutChange.mock.calls[0]![0] });
    expect(edges('dependency').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Dependencies' }));
    expect(edges('dependency')).toHaveLength(0);
    expect(edges('composition')).toHaveLength(1);

    fireEvent.change(screen.getByRole('combobox', { name: 'Show package' }), {
      target: { value: 'p:parking.pricing' },
    });
    expect(screen.getAllByTestId(/^uml-box-/).map((b) => b.dataset.testid)).toEqual([
      'uml-box-parking.pricing.FeeStrategy',
      'uml-box-parking.pricing.HourlyFee',
    ]);
    expect(edges('aggregation')).toHaveLength(0);
    expect(edges('realization')).toHaveLength(1);
    await act(async () => {});
  });

  it('a new type is placed without moving the others', async () => {
    const before = parseProject(allRelationsFiles.slice(0, 8));
    const { onLayoutChange, rerender } = show({ model: before });
    await waitFor(() => expect(onLayoutChange).toHaveBeenCalledTimes(1));
    const saved = onLayoutChange.mock.calls[0]![0];
    expect(saved['parking.pricing.HourlyFee']).toBeUndefined();
    rerender({ model, layout: saved });
    await waitFor(() => expect(onLayoutChange).toHaveBeenCalledTimes(2));
    expect(Object.keys(onLayoutChange.mock.calls[1]![0])).toEqual(['parking.pricing.HourlyFee']);
  });

  it('empty model shows a hint', () => {
    show({ model: { types: [], relations: [], diagnostics: [] } });
    expect(screen.getByText(/No types yet/)).toBeInTheDocument();
  });
});

describe('ClassDiagram — editing (J07)', () => {
  const model = fixtures.parkingLotModel;
  const layout = fixtures.parkingLotLayout;
  const editable = () => {
    const onEdit = vi.fn<NonNullable<ClassDiagramProps['onEdit']>>(() => ({ ok: true }));
    const r = show({ model, layout, onEdit });
    return { ...r, onEdit };
  };
  const dialog = () => screen.getByTestId('diagram-dialog');

  it('is read-only without onEdit', () => {
    show({ model, layout });
    expect(screen.queryByRole('button', { name: '+ Type' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add to ParkingLot' })).toBeNull();
    expect(screen.queryByTestId('uml-edit-f:name')).toBeNull();
  });

  it('adds a type in the most common package', () => {
    const { onEdit } = editable();
    fireEvent.click(screen.getByRole('button', { name: '+ Type' }));
    const d = within(dialog());
    expect(d.getByLabelText('Package')).toHaveValue('parking');
    fireEvent.change(d.getByLabelText('Kind'), { target: { value: 'interface' } });
    fireEvent.change(d.getByLabelText('Name'), { target: { value: 'FeeStrategy' } });
    fireEvent.click(d.getByRole('button', { name: 'Add type' }));
    expect(onEdit).toHaveBeenCalledWith({
      op: 'add-type',
      kind: 'interface',
      name: 'FeeStrategy',
      pkg: 'parking',
    });
    expect(screen.queryByTestId('diagram-dialog')).toBeNull();
  });

  it('adds fields, methods and relationships from a box, and shows refusals', () => {
    const { onEdit } = editable();
    fireEvent.click(screen.getByRole('button', { name: 'Add to ParkingSpot' }));
    let d = within(dialog());
    fireEvent.change(d.getByLabelText('Field name'), { target: { value: 'floor' } });
    fireEvent.change(d.getByLabelText('Type'), { target: { value: 'int' } });
    fireEvent.click(d.getByLabelText('final'));
    fireEvent.click(d.getByRole('button', { name: 'Add field' }));
    expect(onEdit).toHaveBeenLastCalledWith({
      op: 'add-field',
      type: 'parking.ParkingSpot',
      name: 'floor',
      fieldType: 'int',
      visibility: 'private',
      static: false,
      final: true,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add to ParkingSpot' }));
    d = within(dialog());
    fireEvent.click(d.getByRole('tab', { name: 'Method' }));
    fireEvent.change(d.getByLabelText('Method name'), { target: { value: 'fits' } });
    fireEvent.change(d.getByLabelText('Parameters'), { target: { value: 'Vehicle v' } });
    fireEvent.change(d.getByLabelText('Returns'), { target: { value: 'boolean' } });
    fireEvent.click(d.getByRole('button', { name: 'Add method' }));
    expect(onEdit).toHaveBeenLastCalledWith({
      op: 'add-method',
      type: 'parking.ParkingSpot',
      name: 'fits',
      params: [{ name: 'v', type: 'Vehicle' }],
      returns: 'boolean',
      visibility: 'public',
      static: false,
      abstract: false,
    });

    onEdit.mockReturnValueOnce({ ok: false, reason: 'ParkingLot already has a field "spots"' });
    fireEvent.click(screen.getByRole('button', { name: 'Add to ParkingLot' }));
    d = within(dialog());
    fireEvent.click(d.getByRole('tab', { name: 'Relationship' }));
    fireEvent.change(d.getByLabelText('To'), { target: { value: 'parking.ParkingSpot' } });
    fireEvent.change(d.getByLabelText('Relationship'), { target: { value: 'composition' } });
    fireEvent.click(d.getByLabelText('many (List)'));
    fireEvent.change(d.getByLabelText('Field name (optional)'), { target: { value: 'spots' } });
    fireEvent.click(d.getByRole('button', { name: 'Add relationship' }));
    expect(onEdit).toHaveBeenLastCalledWith({
      op: 'add-relation',
      from: 'parking.ParkingLot',
      to: 'parking.ParkingSpot',
      kind: 'composition',
      many: true,
      name: 'spots',
    });
    // Refused: the dialog stays open with the reason.
    expect(within(dialog()).getByRole('alert')).toHaveTextContent('already has a field "spots"');
  });

  it('edits a member: rename then modifiers, or delete', () => {
    const { onEdit } = editable();
    fireEvent.click(within(boxEl('parking.ParkingSpot')).getByTestId('uml-edit-f:vehicle'));
    let d = within(dialog());
    expect(d.getByLabelText('Name')).toHaveValue('vehicle');
    fireEvent.change(d.getByLabelText('Name'), { target: { value: 'parked' } });
    fireEvent.change(d.getByLabelText('Visibility'), { target: { value: 'protected' } });
    fireEvent.click(d.getByRole('button', { name: 'Save' }));
    expect(onEdit.mock.calls.map((c) => c[0])).toEqual([
      {
        op: 'rename-member',
        type: 'parking.ParkingSpot',
        member: { kind: 'field', name: 'vehicle' },
        to: 'parked',
      },
      {
        op: 'set-modifiers',
        type: 'parking.ParkingSpot',
        member: { kind: 'field', name: 'parked' },
        visibility: 'protected',
        static: false,
        final: false,
      },
    ]);
    fireEvent.click(within(boxEl('parking.ParkingSpot')).getByTestId('uml-edit-m:1'));
    d = within(dialog());
    fireEvent.click(d.getByRole('button', { name: 'Delete method' }));
    expect(onEdit).toHaveBeenLastCalledWith({
      op: 'delete-member',
      type: 'parking.ParkingSpot',
      member: { kind: 'method', index: 1 },
    });
  });

  it('offers undo and redo when given', () => {
    const onUndo = vi.fn();
    show({ model, layout, onEdit: () => ({ ok: true }), onUndo, onRedo: vi.fn(), canUndo: true });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  });
});

describe('ClassDiagram — review overlays (J14)', () => {
  const model = fixtures.parkingLotModel;
  const layout = fixtures.parkingLotLayout;
  const [a, b, c] = model.types.map((t) => t.fqn) as [string, string, string];

  it('colours pattern roles, dims the rest, and shows a legend', () => {
    show({
      model,
      layout,
      overlay: {
        title: 'Strategy · high confidence',
        roles: { [a]: { role: 'Context', tone: 0 }, [b]: { role: 'Strategy', tone: 1 } },
        legend: [
          { role: 'Context', tone: 0 },
          { role: 'Strategy', tone: 1 },
        ],
      },
    });
    expect(boxEl(a)).toHaveAttribute('data-role', 'Context');
    expect(within(boxEl(a)).getByTestId('uml-role')).toHaveTextContent('Context');
    expect(boxEl(b)).toHaveAttribute('data-role', 'Strategy');
    expect(boxEl(c)).not.toHaveAttribute('data-role');
    expect(boxEl(c).className).toContain('opacity-50');
    expect(screen.getByTestId('pattern-legend')).toHaveTextContent('Strategy · high confidence');
    expect(screen.getByTestId('pattern-legend')).toHaveTextContent('ContextStrategy');
  });

  it('shows finding badges with the worst severity', () => {
    show({ model, layout, badges: { [a]: { count: 2, severity: 'error' } } });
    const badge = within(boxEl(a)).getByTestId('uml-badge');
    expect(badge).toHaveTextContent('2');
    expect(badge).toHaveAttribute('data-severity', 'error');
    expect(within(boxEl(b)).queryByTestId('uml-badge')).toBeNull();
    expect(screen.queryByTestId('pattern-legend')).toBeNull();
  });
});
