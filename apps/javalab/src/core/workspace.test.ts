import { describe, expect, it } from 'vitest';
import { safeParseReadable } from '@repo/platform';
import {
  CodeBoardSchema,
  CURRENT_SCHEMA_VERSION,
  decodeWorkspace,
  encodeChanges,
  encodeWorkspace,
  workspaceKit,
  type WorkspaceDeps,
} from './index';

function testDeps(): WorkspaceDeps {
  let n = 0;
  return { newId: (kind) => `${kind}_${++n}`, now: () => '2026-11-06T00:00:00.000Z' };
}

describe('code boards', () => {
  it('a blank board is a valid sandbox code board with Main.java', () => {
    const data = workspaceKit.emptyWorkspaceData(testDeps());
    const board = Object.values(data.boards)[0]!;
    expect(safeParseReadable(CodeBoardSchema, board)).toEqual({ ok: true, value: board });
    expect(board).toMatchObject({ kind: 'code', mode: 'sandbox', javaVersion: 21 });
    expect(board.files.map((f) => f.path)).toEqual(['Main.java']);
  });

  it('rejects bad boards with readable messages', () => {
    const board = Object.values(workspaceKit.emptyWorkspaceData(testDeps()).boards)[0]!;
    const res = safeParseReadable(CodeBoardSchema, {
      ...board,
      kind: 'system',
      files: [
        { path: 'Parking/Lot.java', content: '' },
        { path: 'A.java', content: '' },
        { path: 'A.java', content: '' },
      ],
    });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errors.some((e) => e.startsWith('kind:'))).toBe(true);
    expect(res.errors).toContain(
      'files[0].path: must look like "pkg/sub/Name.java" (lower-case package folders)',
    );
    expect(res.errors).toContain('files[2].path: Duplicate file "A.java"');
  });
});

describe('decodeWorkspace / encode', () => {
  it('first run: one project, one board, needs writing', () => {
    const d = decodeWorkspace(null, testDeps());
    expect(d.rewrite).toBe(true);
    expect(d.data.projects).toHaveLength(1);
    expect(d.activeBoardId).toBe(d.data.projects[0]!.boardIds[0]);
  });

  it('round-trips what it encodes, without rewriting', () => {
    const deps = testDeps();
    const first = decodeWorkspace(null, deps);
    const { data } = workspaceKit.createBoard(
      first.data,
      deps,
      first.data.projects[0]!.id,
      'Parking lot',
    );
    const stored = encodeWorkspace(data, { activeBoardId: 'board_3' });
    expect(stored.workspace.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    const again = decodeWorkspace(stored, deps);
    expect(again).toMatchObject({ rewrite: false, warnings: [], activeBoardId: 'board_3' });
    expect(again.data).toEqual(data);
  });

  it('migrates an unversioned document', () => {
    const deps = testDeps();
    const stored = encodeWorkspace(decodeWorkspace(null, deps).data, {});
    delete stored.workspace.schemaVersion;
    const d = decodeWorkspace(stored, deps);
    expect(d.rewrite).toBe(true);
    expect(d.warnings).toEqual([]);
  });

  it('skips and backs up invalid boards, repairing the project', () => {
    const deps = testDeps();
    const stored = encodeWorkspace(decodeWorkspace(null, deps).data, {});
    stored.boards[0] = { id: stored.boards[0]!.id, board: { nonsense: true } };
    const d = decodeWorkspace(stored, deps);
    expect(d.rewrite).toBe(true);
    expect(d.warnings[0]).toMatch(/^Board "board_2" skipped:/);
    expect(d.backups[0]?.reason).toBe('invalid code board "board_2"');
    // The project got a fresh board so it is still usable.
    expect(Object.keys(d.data.boards)).toHaveLength(1);
  });

  it('refuses a document from a newer JavaLab but still opens', () => {
    const deps = testDeps();
    const stored = encodeWorkspace(decodeWorkspace(null, deps).data, {});
    stored.workspace.schemaVersion = 99;
    const d = decodeWorkspace(stored, deps);
    expect(d.warnings[0]).toMatch(/newer JavaLab/);
    expect(d.backups).toHaveLength(1);
  });

  it('encodeChanges writes only boards that changed and removes deleted ones', () => {
    const deps = testDeps();
    const a = decodeWorkspace(null, deps).data;
    const pid = a.projects[0]!.id;
    const b = workspaceKit.createBoard(a, deps, pid).data;
    const c = workspaceKit.renameBoard(b, deps, 'board_3', 'Renamed');
    expect(encodeChanges(b, c, {}).put.map((r) => r.id)).toEqual(['board_3']);
    const d = workspaceKit.deleteBoard(c, deps, 'board_2');
    const w = encodeChanges(c, d, { activeBoardId: 'board_3' });
    expect(w).toMatchObject({ put: [], remove: ['board_2'], ui: { activeBoardId: 'board_3' } });
  });
});
