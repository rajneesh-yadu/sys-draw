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
}
