/**
 * Parses the active board once (one worker) for every pane that shows its structure, and reviews
 * the result (J14 rule engine + pattern detection) on every CodeModel change.
 */
import { useMemo, type ReactNode } from 'react';
import { reviewModel } from '@/rules';
import { BoardModelContext, BoardReviewContext, useCodeModel } from './code-model';
import { useWorkspace } from './context';
import { activeBoard } from './store';

export function BoardModelProvider({ children }: { children: ReactNode }) {
  const files = useWorkspace((s) => activeBoard(s).files);
  const model = useCodeModel(files);
  const review = useMemo(() => {
    const r = reviewModel(model);
    for (const e of r.errors) console.error('[javalab] Review rule failed:', e);
    return r;
  }, [model]);
  return (
    <BoardModelContext.Provider value={model}>
      <BoardReviewContext.Provider value={review}>{children}</BoardReviewContext.Provider>
    </BoardModelContext.Provider>
  );
}
