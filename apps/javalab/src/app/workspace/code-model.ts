/**
 * useCodeModel: the parsed CodeModel of a board's files. In the browser it parses in a Web Worker
 * (latest-wins); without Worker support (tests) it parses synchronously during render.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CodeModel, SourceFile } from '@/core';
import { createModelClient, EMPTY_MODEL, type ModelClient } from '@/model';
import { EMPTY_REVIEW, type Review } from '@/rules';

export function useCodeModel(files: readonly SourceFile[]): CodeModel {
  const [client] = useState<ModelClient>(() => createModelClient());
  useEffect(() => () => client.dispose(), [client]);

  const syncModel = useMemo(() => (client.sync ? client.parseSync(files) : null), [client, files]);
  const [asyncModel, setAsyncModel] = useState<CodeModel>(EMPTY_MODEL);
  useEffect(() => {
    if (client.sync) return;
    let alive = true;
    client.parse(files).then(
      (m) => {
        if (alive) setAsyncModel(m);
      },
      () => {}, // disposed or worker error: keep the last model
    );
    return () => {
      alive = false;
    };
  }, [client, files]);

  return syncModel ?? asyncModel;
}

/** The active board's CodeModel, parsed once and shared by the editor and the diagram. */
export const BoardModelContext = createContext<CodeModel | null>(null);

export function useBoardModel(): CodeModel {
  const model = useContext(BoardModelContext);
  if (!model)
    throw new Error('BoardModelContext is missing (wrap the panes in BoardModelProvider)');
  return model;
}

/** The active board's design review (J14): rule findings and pattern matches of its CodeModel. */
export const BoardReviewContext = createContext<Review | null>(null);

export function useBoardReview(): Review {
  return useContext(BoardReviewContext) ?? EMPTY_REVIEW;
}
