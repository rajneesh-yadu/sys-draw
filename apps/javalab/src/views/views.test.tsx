/**
 * J08 views on the J02 fixture trace. J-F3: step back 10 steps and the memory view matches what
 * it showed before. J-F4: `b = a` shows two arrows to one object and greys the orphaned one.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fixtures } from '@/core';
import { prepareTrace, stateAt, TracePlayer } from '@/trace';
import {
  ConsoleView,
  MemoryView,
  memoryModel,
  ObjectDiagram,
  objectDiagram,
  objectTitle,
  PlayerBar,
  usePlayer,
} from './index';

const trace = fixtures.counterTrace;
const p = prepareTrace(trace);

function Harness({ player }: { player: TracePlayer }) {
  const snap = usePlayer(player)!;
  return (
    <>
      <PlayerBar player={player} />
      <MemoryView exec={snap.exec} />
      <ConsoleView trace={trace} exec={snap.exec} />
    </>
  );
}

/** The DOM as text with attributes sorted (React may reuse a node and add attributes in another order). */
function canonical(el: Element): string {
  const attrs = [...el.attributes]
    .map((a) => `${a.name}="${a.value}"`)
    .sort()
    .join(' ');
  const kids = [...el.childNodes]
    .map((n) => (n.nodeType === 1 ? canonical(n as Element) : (n.textContent ?? '')))
    .join('');
  return `<${el.tagName.toLowerCase()} ${attrs}>${kids}</>`;
}

const arrowsTo = (id: string) =>
  [...screen.getByTestId('memory-arrows').querySelectorAll(`path[data-to="${id}"]`)].map((e) =>
    e.getAttribute('data-from'),
  );

describe('memory model', () => {
  it('groups statics, heap and the String pool, in id order', () => {
    const m = memoryModel(stateAt(p, 10));
    expect(m.statics.map((o) => o.id)).toEqual(['@static:demo.Counter']);
    expect(m.heap.map((o) => o.id)).toEqual(['@1', '@2', '@4']);
    expect(m.pool.map((o) => o.id)).toEqual(['@3', '@5']);
    expect(m.threads[0]!.frames[0]!.cells.map((c) => c.label)).toEqual(['args', 'a', 'b']);
  });

  it('draws one arrow per reference, from frames and from fields', () => {
    const m = memoryModel(stateAt(p, 3)); // inside new Counter("clicks")
    expect(m.arrows).toEqual([
      { from: 't1/f0/this', to: '@2' },
      { from: 't1/f0/name', to: '@3' },
      { from: 't1/f1/args', to: '@1' },
      { from: '@2.name', to: '@3' },
    ]);
  });

  it('keeps non-interned strings on the heap, not in the pool', () => {
    const m = memoryModel(stateAt(p, 36));
    expect(m.heap.map((o) => o.id)).toContain('@6');
    expect(m.pool.map((o) => o.id)).not.toContain('@6');
  });
});

describe('MemoryView (J-F4)', () => {
  it('b = a: two arrows to one object; the orphaned object is greyed', () => {
    render(<MemoryView exec={stateAt(p, 9)} />);
    expect(arrowsTo('@2')).toEqual(['t1/f0/a']);
    expect(arrowsTo('@4')).toEqual(['t1/f0/b']);
    expect(screen.getByTestId('memory-view').querySelector('[data-heap-id="@4"]')).toHaveAttribute(
      'data-collectable',
      'false',
    );
    cleanupAndRender(10);
    expect(arrowsTo('@2')).toEqual(['t1/f0/a', 't1/f0/b']);
    expect(arrowsTo('@4')).toEqual([]);
    const orphan = screen.getByTestId('memory-view').querySelector('[data-heap-id="@4"]')!;
    expect(orphan).toHaveAttribute('data-collectable', 'true');
    expect(within(orphan as HTMLElement).getByText('collectable')).toBeInTheDocument();
    // its interned name stays in the pool, not greyed
    const pool = screen.getByTestId('band-pool');
    expect(pool.querySelector('[data-heap-id="@5"]')).toHaveAttribute('data-collectable', 'false');
    expect(screen.getByText(/not when the JVM/)).toBeInTheDocument();
  });

  it('hovering a value highlights its arrow and target', () => {
    render(<MemoryView exec={stateAt(p, 10)} />);
    const cell = screen.getByTestId('memory-view').querySelector('[data-cell-key="t1/f0/b"]')!;
    fireEvent.mouseEnter(cell);
    const hot = [...document.querySelectorAll('path[data-highlighted="true"]')];
    expect(hot.map((e) => e.getAttribute('data-from'))).toEqual(['t1/f0/b']);
    expect(document.querySelector('[data-heap-id="@2"]')!.className).toContain('ring-2');
    // hovering an object highlights every arrow into it
    fireEvent.mouseEnter(document.querySelector('[data-heap-id="@2"]')!);
    expect(document.querySelectorAll('path[data-highlighted="true"]')).toHaveLength(2);
  });
});

function cleanupAndRender(i: number) {
  document.body.innerHTML = '';
  render(<MemoryView exec={stateAt(p, i)} />);
}

describe('player + memory view (J-F3)', () => {
  it('step back 10 steps: the memory view is exactly what it showed before', () => {
    const player = new TracePlayer(trace, { at: 22 });
    render(<Harness player={player} />);
    const view = () => canonical(screen.getByTestId('memory-view'));
    const console = () => canonical(screen.getByTestId('console-view'));
    const before = view();
    const beforeConsole = console();
    const step = screen.getByRole('button', { name: 'Step into' });
    for (let k = 0; k < 10; k++) fireEvent.click(step);
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 32 / 39');
    expect(view()).not.toBe(before);
    const back = screen.getByRole('button', { name: 'Step back' });
    for (let k = 0; k < 10; k++) fireEvent.click(back);
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 22 / 39');
    expect(view()).toBe(before);
    expect(console()).toBe(beforeConsole);
  });

  it('every step looks the same whether reached forwards, backwards or by seeking', () => {
    const forward: string[] = [];
    const player = new TracePlayer(trace);
    render(<Harness player={player} />);
    const view = () => canonical(screen.getByTestId('memory-view'));
    for (let i = 0; i < trace.steps.length; i++) {
      act(() => player.seek(i));
      forward.push(view());
    }
    for (let i = trace.steps.length - 1; i >= 0; i--) {
      act(() => player.seek(i));
      expect(view()).toBe(forward[i]);
    }
    act(() => player.seek(33));
    expect(view()).toBe(forward[33]);
  });

  it('player bar: over / out / scrubber / narration / disabled ends', () => {
    const player = new TracePlayer(trace, { at: 11 });
    render(<Harness player={player} />);
    fireEvent.click(screen.getByRole('button', { name: 'Step over' }));
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 14 / 39');
    fireEvent.click(screen.getByRole('button', { name: 'Step into' }));
    fireEvent.click(screen.getByRole('button', { name: 'Step into' }));
    expect(screen.getByTestId('player-event')).toHaveTextContent(
      'call · increment · demo/Counter.java:15',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Step out' }));
    expect(screen.getByTestId('player-position')).toHaveTextContent('Step 18 / 39');
    fireEvent.change(screen.getByRole('slider', { name: 'Timeline' }), { target: { value: '10' } });
    expect(screen.getByTestId('player-note')).toHaveTextContent(
      'a and b now point at the same object',
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Timeline' }), { target: { value: '0' } });
    expect(screen.getByRole('button', { name: 'Step back' })).toBeDisabled();
    fireEvent.change(screen.getByRole('slider', { name: 'Timeline' }), { target: { value: '39' } });
    expect(screen.getByRole('button', { name: 'Step into' })).toBeDisabled();
  });
});

describe('ConsoleView', () => {
  it('prints output up to the current step and the outcome at the end', () => {
    const { rerender } = render(<ConsoleView trace={trace} exec={stateAt(p, 35)} />);
    expect(screen.getByText('No output yet.')).toBeInTheDocument();
    rerender(<ConsoleView trace={trace} exec={stateAt(p, 37)} />);
    expect(screen.getByTestId('console-stdout').textContent).toBe('clicks=5\ncreated 2\n');
    expect(screen.queryByTestId('console-outcome')).toBeNull();
    rerender(<ConsoleView trace={trace} exec={stateAt(p, 39)} />);
    expect(screen.getByTestId('console-outcome')).toHaveTextContent('Program finished');
  });

  it('shows stderr and the error of a failed run', () => {
    const failed = {
      ...trace,
      stderr: 'Exception in thread "main" java.lang.IllegalStateException: boom\n',
      outcome: 'exception' as const,
      error: { type: 'java.lang.IllegalStateException', message: 'boom' },
    };
    render(<ConsoleView trace={failed} exec={stateAt(p, 39)} />);
    expect(screen.getByTestId('console-stderr')).toHaveTextContent('IllegalStateException: boom');
    expect(screen.getByTestId('console-outcome')).toHaveTextContent(
      'Program ended with an exception: java.lang.IllegalStateException — boom',
    );
  });
});

describe('object diagram', () => {
  it('names objects by the variables that refer to them and greys orphans', () => {
    const d = objectDiagram(stateAt(p, 10));
    expect(d.boxes.map(objectTitle)).toEqual(['a, b : Counter', '@4 : Counter']);
    expect(d.boxes[0]!.attrs).toEqual([
      { name: 'name', text: '"clicks"' },
      { name: 'count', text: '0' },
    ]);
    expect(d.boxes.map((b) => b.collectable)).toEqual([false, true]);
    expect(objectDiagram(stateAt(p, 3)).boxes.map(objectTitle)).toEqual(['this : Counter']);
    expect(objectDiagram(stateAt(p, 0)).boxes).toEqual([]);
  });

  it('renders boxes and links between program objects', () => {
    const node = {
      id: '@9',
      cls: 'demo.Node',
      kind: 'object' as const,
      fields: { next: { k: 'ref' as const, id: '@10' } },
    };
    const next = {
      id: '@10',
      cls: 'demo.Node',
      kind: 'object' as const,
      fields: { next: { k: 'null' as const } },
    };
    const exec = stateAt(p, 10);
    const linked = {
      ...exec,
      heap: new Map([...exec.heap, ['@9', node], ['@10', next]]),
      collectable: new Set(['@4']),
    };
    render(<ObjectDiagram exec={linked} />);
    expect(screen.getByTestId('object-box-@4')).toHaveAttribute('data-collectable', 'true');
    expect(screen.getByTestId('object-link-@9-next')).toHaveAttribute('data-to', '@10');
    expect(screen.getByText('a, b : Counter')).toBeInTheDocument();
    expect(screen.getByText('next = null')).toBeInTheDocument();
  });
});
