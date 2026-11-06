import type { Range } from '@/core';
import type { DecorationSpec, MarkerSpec } from '../decorations';

export interface MonacoViewProps {
  boardId: string;
  /** Board path of the file shown. */
  path: string;
  value: string;
  /** All file paths on the board (models of other paths are disposed). */
  knownPaths: readonly string[];
  markers: readonly MarkerSpec[];
  decorations: readonly DecorationSpec[];
  /** Scroll this line into view when it changes (current step). */
  revealLine?: number | undefined;
  theme: 'light' | 'dark';
  readOnly?: boolean;
  onChange(value: string): void;
  onToggleBreakpoint(line: number): void;
  /** Cmd/Ctrl+S. */
  onSave(): void;
  /** Select and show this range whenever `nonce` changes (a click in the diagram). */
  select?: { range: Range; nonce: number } | undefined;
  /** The caret moved to this 1-based line. */
  onCursor?: ((line: number) => void) | undefined;
}
