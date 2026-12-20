/**
 * The Coding | Workflow split (J22): a draggable divider that is also a keyboard separator
 * (arrow keys; double-click or Home restores the default). While dragging the position is local;
 * it is saved when the drag ends.
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { SPLIT_MAX, SPLIT_MIN } from '@/core';
import { clampSplit, roundSplit, SPLIT_STEP } from './layout';

export function SplitPane({
  split,
  onSplit,
  left,
  right,
}: {
  split: number;
  /** Save a new share; `undefined` restores the default. */
  onSplit: (split: number | undefined) => void;
  left: ReactNode;
  right: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? split;
  const width = () => box.current?.getBoundingClientRect().width;

  const fromPointer = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return null;
    return clampSplit((clientX - r.left) / r.width, r.width);
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection, no focus theft from the editor
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const s = fromPointer(e.clientX);
    if (s !== null) setDrag(s);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    const s = fromPointer(e.clientX);
    if (s !== null) setDrag(s);
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const s = fromPointer(e.clientX) ?? drag;
    setDrag(null);
    onSplit(roundSplit(s));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // layout shortcuts have their own handlers
    const step = (d: number) => {
      e.preventDefault();
      onSplit(roundSplit(clampSplit(split + d, width())));
    };
    if (e.key === 'ArrowLeft') step(-SPLIT_STEP);
    else if (e.key === 'ArrowRight') step(SPLIT_STEP);
    else if (e.key === 'Home') {
      e.preventDefault();
      onSplit(undefined);
    }
  };

  return (
    <div ref={box} data-testid="center-split" className="flex min-h-0 flex-1">
      <div
        data-testid="split-left"
        style={{ flexBasis: `${shown * 100}%`, minWidth: 0 }}
        className="flex min-h-0 min-w-0 grow-0 shrink-0 flex-col [&>*]:flex-1"
      >
        {left}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize Coding and Workflow"
        aria-valuemin={SPLIT_MIN * 100}
        aria-valuemax={SPLIT_MAX * 100}
        aria-valuenow={Math.round(shown * 100)}
        aria-valuetext={`Coding ${Math.round(shown * 100)}%`}
        tabIndex={0}
        data-testid="split-divider"
        title="Drag to resize; double-click to restore"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={() => setDrag(null)}
        onDoubleClick={() => onSplit(undefined)}
        onKeyDown={onKey}
        className={`w-1 shrink-0 cursor-col-resize touch-none select-none bg-[var(--border-hairline)] hover:bg-[var(--accent)] focus-visible:bg-[var(--accent)] transition-colors duration-150 ${
          drag !== null ? 'bg-[var(--accent)]' : ''
        }`}
      />
      <div data-testid="split-right" className="flex min-h-0 min-w-0 flex-1 flex-col [&>*]:flex-1">
        {right}
      </div>
    </div>
  );
}
