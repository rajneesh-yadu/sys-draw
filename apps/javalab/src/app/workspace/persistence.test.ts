import { describe, expect, it } from 'vitest';
import { createMemoryAdapter } from '@repo/platform';
import { openWorkspace } from './persistence';
import { activeBoard } from './store';

describe('JavaLab workspace persistence', () => {
  it('creates code boards and saves them; reopening restores them', async () => {
    const adapter = createMemoryAdapter();
    const first = await openWorkspace(adapter, { delayMs: 10_000 });
    expect(adapter.state?.boards).toHaveLength(1);

    const s = first.store.getState();
    expect(s.createBoard(undefined, 'Parking lot')).toEqual({ ok: true });
    const created = activeBoard(first.store.getState());
    expect(created.name).toBe('Parking lot');
    first.store.getState().setFileContent(created.id, 'Main.java', 'class Main {}');
    expect(first.store.getState().saveState).toBe('unsaved');
    await first.autosave.flush();
    expect(first.store.getState().saveState).toBe('saved');

    const row = adapter.state!.boards.find((b) => b.id === created.id)!;
    expect(row.board).toMatchObject({ kind: 'code', name: 'Parking lot' });
    expect(adapter.state!.ui).toEqual({ activeBoardId: created.id });
    await first.autosave.stop();

    const second = await openWorkspace(adapter);
    const reopened = activeBoard(second.store.getState());
    expect(reopened.id).toBe(created.id);
    expect(reopened.files[0]?.content).toBe('class Main {}');
    expect(adapter.backups).toEqual([]);
    await second.autosave.stop();
  });

  it('writes only the boards that changed', async () => {
    const adapter = createMemoryAdapter();
    const ws = await openWorkspace(adapter, { delayMs: 10_000 });
    ws.store.getState().createBoard();
    ws.store.getState().createBoard();
    await ws.autosave.flush();
    const before = adapter.writes;
    const boards = adapter.state!.boards.map((b) => b.board);
    ws.store.getState().renameBoard(adapter.state!.boards[0]!.id, 'Only me');
    await ws.autosave.flush();
    expect(adapter.writes).toBe(before + 1);
    const after = adapter.state!.boards.map((b) => b.board);
    expect(after.slice(1)).toEqual(boards.slice(1));
    await ws.autosave.stop();
  });

  it('prefers the board named in the URL, and reports invalid actions', async () => {
    const adapter = createMemoryAdapter();
    const a = await openWorkspace(adapter, { delayMs: 10_000 });
    a.store.getState().createBoard();
    const firstId = a.store.getState().data.projects[0]!.boardIds[0]!;
    await a.autosave.stop();
    const b = await openWorkspace(adapter, { preferBoardId: firstId });
    expect(b.store.getState().activeBoardId).toBe(firstId);
    expect(b.store.getState().renameBoard(firstId, '  ')).toEqual({
      ok: false,
      reason: 'Board name must not be empty',
    });
    await b.autosave.stop();
  });

  it('backs up stored data it cannot read', async () => {
    const adapter = createMemoryAdapter({
      workspace: { schemaVersion: 1, settings: {}, projects: 'no' },
      boards: [{ id: 'board_x', board: { kind: 'system' } }],
    });
    const ws = await openWorkspace(adapter);
    expect(ws.warnings).toHaveLength(2);
    expect(adapter.backups.map((b) => b.reason)).toEqual([
      'invalid JavaLab workspace document',
      'invalid code board "board_x"',
    ]);
    expect(adapter.state!.boards).toHaveLength(1);
    await ws.autosave.stop();
  });
});
