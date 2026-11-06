/**
 * Board kinds: one shared database holds boards of every app. SysDraw boards are `system`,
 * JavaLab boards are `code`. Boards saved before kinds existed are `system` (migrated by SysDraw).
 * Each app keeps its boards in its own workspace scope (see persistence `scope`, J01); links
 * connect boards across scopes.
 */
import { z } from 'zod';

export const BOARD_KINDS = ['system', 'code'] as const;
export const BoardKindSchema = z.enum(BOARD_KINDS);
export type BoardKind = z.infer<typeof BoardKindSchema>;

export const DEFAULT_BOARD_KIND: BoardKind = 'system';

/** Which app opens a board of this kind (host route prefix). */
export const BOARD_KIND_APP = { system: 'sysdraw', code: 'javalab' } as const satisfies Record<
  BoardKind,
  string
>;
export type AppId = (typeof BOARD_KIND_APP)[BoardKind];

/** Raw-JSON migration helper: give every board in `boards` without a kind `kind`. Pure. */
export function withDefaultBoardKind(
  boards: unknown,
  kind: BoardKind = DEFAULT_BOARD_KIND,
): unknown {
  if (!Array.isArray(boards)) return boards;
  return boards.map((b: unknown) =>
    typeof b === 'object' && b !== null && !Array.isArray(b) && !('kind' in b) ? { ...b, kind } : b,
  );
}
