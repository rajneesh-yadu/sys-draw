/** Parses the active board once (one worker) for every pane that shows its structure. */
import type { ReactNode } from 'react';
import { BoardModelContext, useCodeModel } from './code-model';
import { useWorkspace } from './context';
import { activeBoard } from './store';

export function BoardModelProvider({ children }: { children: ReactNode }) {
  const files = useWorkspace((s) => activeBoard(s).files);
  const model = useCodeModel(files);
  return <BoardModelContext.Provider value={model}>{children}</BoardModelContext.Provider>;
}
