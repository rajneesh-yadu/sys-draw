import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// Monaco can't run in jsdom: unit tests get a plain textarea with the same props.
// eslint-disable-next-line boundaries/dependencies -- test-only swap of Monaco's internals
vi.mock('@/editor/monaco/MonacoView', async () => await import('@/editor/monaco/MonacoView.stub'));

// React Flow (diagram, J06) measures nodes with ResizeObserver and reads the viewport transform
// with DOMMatrixReadOnly; jsdom has neither. Nodes are measured as 0×0, so lines use the
// estimated sizes the diagram declares up front.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
class DOMMatrixReadOnlyStub {
  m22: number;
  constructor(transform?: string) {
    const scale = /scale\(([\d.]+)\)/.exec(transform ?? '')?.[1];
    this.m22 = scale === undefined ? 1 : Number(scale);
  }
}
globalThis.DOMMatrixReadOnly ??= DOMMatrixReadOnlyStub as unknown as typeof DOMMatrixReadOnly;
