/**
 * The JavaLab workspace store (Zustand, vanilla): all projects and code boards, the active board,
 * and the save status. Every edit goes through the core `workspaceKit`, so untouched boards keep
 * their identity and autosave writes only what changed.
 */
import { WorkspaceError, type DispatchResult } from '@repo/platform';
import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  defaultDeps,
  workspaceKit as kit,
  type CodeBoard,
  type JavaLabData,
  type JavaVersion,
  type WorkspaceDeps,
} from '@/core';

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'error' | 'off';

export interface WorkspaceState {
  data: JavaLabData;
  activeBoardId: string;
  saveState: SaveState;
  saveError?: string | undefined;

  selectBoard(boardId: string): void;
  /** Open the project's first board. */
  selectProject(projectId: string): void;
  createProject(name?: string): DispatchResult;
  renameProject(projectId: string, name: string): DispatchResult;
  /** New code board in `projectId` (default: the active board's project); becomes active. */
  createBoard(projectId?: string, name?: string): DispatchResult;
  renameBoard(boardId: string, name: string): DispatchResult;
  deleteBoard(boardId: string): DispatchResult;
  setFileContent(boardId: string, path: string, content: string): DispatchResult;
  setJavaVersion(boardId: string, version: JavaVersion): DispatchResult;
  setSaveState(state: SaveState, error?: string): void;
}

export type WorkspaceStore = StoreApi<WorkspaceState>;

const ok: DispatchResult = { ok: true };

/** Run a kit op; a `WorkspaceError` becomes `{ ok: false, reason }` instead of a throw. */
function attempt(fn: () => void): DispatchResult {
  try {
    fn();
    return ok;
  } catch (e) {
    if (e instanceof WorkspaceError) return { ok: false, reason: e.message };
    throw e;
  }
}

export function activeBoard(s: Pick<WorkspaceState, 'data' | 'activeBoardId'>): CodeBoard {
  return kit.requireBoard(s.data, s.activeBoardId);
}

export function createWorkspaceStore(
  initial: { data: JavaLabData; activeBoardId: string },
  deps: WorkspaceDeps = defaultDeps,
): WorkspaceStore {
  return createStore<WorkspaceState>()((set, get) => {
    const putBoard = (board: CodeBoard) => set({ data: kit.putBoard(get().data, deps, board) });

    return {
      data: initial.data,
      activeBoardId: initial.activeBoardId,
      saveState: 'saved',

      selectBoard(boardId) {
        kit.requireBoard(get().data, boardId);
        if (get().activeBoardId !== boardId) set({ activeBoardId: boardId });
      },
      selectProject(projectId) {
        const first = kit.requireProject(get().data, projectId).boardIds[0];
        if (first !== undefined) get().selectBoard(first);
      },
      createProject(name) {
        return attempt(() => {
          const r = kit.createProject(get().data, deps, name);
          set({ data: r.data, activeBoardId: r.boardId });
        });
      },
      renameProject(projectId, name) {
        return attempt(() => set({ data: kit.renameProject(get().data, deps, projectId, name) }));
      },
      createBoard(projectId, name) {
        return attempt(() => {
          const pid = projectId ?? activeBoard(get()).projectId;
          const r = kit.createBoard(get().data, deps, pid, name);
          set({ data: r.data, activeBoardId: r.boardId });
        });
      },
      renameBoard(boardId, name) {
        return attempt(() => set({ data: kit.renameBoard(get().data, deps, boardId, name) }));
      },
      deleteBoard(boardId) {
        return attempt(() => {
          const { data, activeBoardId } = get();
          const project = kit.projectOfBoard(data, boardId);
          const next = kit.deleteBoard(data, deps, boardId);
          let active = activeBoardId;
          if (activeBoardId === boardId && project) {
            const i = project.boardIds.indexOf(boardId);
            active = project.boardIds[i + 1] ?? project.boardIds[i - 1] ?? active;
          }
          set({ data: next, activeBoardId: active });
        });
      },
      setFileContent(boardId, path, content) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          const file = board.files.find((f) => f.path === path);
          if (!file) throw new WorkspaceError(`No file "${path}" in this board`);
          if (file.content === content) return;
          putBoard({
            ...board,
            files: board.files.map((f) => (f.path === path ? { ...f, content } : f)),
          });
        });
      },
      setJavaVersion(boardId, version) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          if (board.javaVersion !== version) putBoard({ ...board, javaVersion: version });
        });
      },
      setSaveState(saveState, error) {
        set({ saveState, saveError: error });
      },
    };
  });
}
