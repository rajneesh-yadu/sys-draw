import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// Monaco can't run in jsdom: unit tests get a plain textarea with the same props.
// eslint-disable-next-line boundaries/dependencies -- test-only swap of Monaco's internals
vi.mock('@/editor/monaco/MonacoView', async () => await import('@/editor/monaco/MonacoView.stub'));
