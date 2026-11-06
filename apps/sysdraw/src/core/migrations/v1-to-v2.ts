import { withDefaultBoardKind } from '@repo/platform';
import type { Migration, RawDoc } from './types';

/**
 * v2 (M01) = boards carry the platform board `kind`. Every board saved by SysDraw before the
 * monorepo is a system-design board, so missing kinds become 'system'. Nothing else changes.
 */
export const v1ToV2: Migration = {
  from: 1,
  to: 2,
  description: "Add board kind 'system'",
  up(doc: RawDoc): RawDoc {
    return {
      ...doc,
      ...(doc.boards === undefined ? {} : { boards: withDefaultBoardKind(doc.boards, 'system') }),
      schemaVersion: 2,
    };
  },
};
