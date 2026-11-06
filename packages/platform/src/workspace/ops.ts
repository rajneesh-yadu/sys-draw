/**
 * Workspace data and its pure operations: projects and boards (tabs), shared by every app.
 * Every op returns a new `WorkspaceData` and leaves untouched boards/layouts as the same objects,
 * so persistence can save only what changed (reference comparison). Ops throw `WorkspaceError`.
 * An app binds the kit with what a blank board and an empty layout look like (`createWorkspaceKit`).
 */
import type { BoardKind } from './board';

export interface BaseProject {
  id: string;
  name: string;
  /** Tab order. */
  boardIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** The fields every board has, whatever app owns it. */
export interface BaseBoard {
  id: string;
  projectId: string;
  name: string;
  kind?: BoardKind;
}

export interface WorkspaceData<B extends BaseBoard, L, S, P extends BaseProject = BaseProject> {
  settings: S;
  /** Sidebar order. Each project's `boardIds` is its tab order. */
  projects: P[];
  boards: Record<string, B>;
  /** View-only layout per board, saved by persistence next to the board. */
  layouts: Record<string, L>;
}

export interface WorkspaceDeps {
  newId: (kind: 'board' | 'project') => string;
  /** ISO-8601 timestamp. */
  now: () => string;
}

export class WorkspaceError extends Error {
  override name = 'WorkspaceError';
}

export const workspaceFail = (msg: string): never => {
  throw new WorkspaceError(msg);
};
const fail = workspaceFail;

export const DEFAULT_PROJECT_NAME = 'My project';
export const DEFAULT_BOARD_PREFIX = 'Board';

/** Trimmed, non-empty, at most 120 characters; else `WorkspaceError` naming `what`. */
export function cleanName(name: string, what: string): string {
  const n = name.trim();
  if (n === '') fail(`${what} name must not be empty`);
  if (n.length > 120) fail(`${what} name must be at most 120 characters`);
  return n;
}

/** `base` if free, else `base 2`, `base 3`… (case-insensitive). */
export function uniqueName(base: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((t) => t.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base} ${i}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = [...items];
  const [item] = out.splice(from, 1);
  if (item === undefined) return out;
  const clamped = Math.max(0, Math.min(to, out.length));
  out.splice(clamped, 0, item);
  return out;
}

export interface WorkspaceKitOptions<B extends BaseBoard, L, S, D extends WorkspaceDeps> {
  /** A fresh, empty board of this app (not yet added to any project). */
  blankBoard: (deps: D, projectId: string, name: string, settings: S) => B;
  emptyLayout: () => L;
  /** Settings of a first-run workspace. */
  defaultSettings: S;
}

/** All ops bound to one app's board type. Signatures match the app-facing functions 1:1. */
export function createWorkspaceKit<
  B extends BaseBoard,
  L,
  S,
  P extends BaseProject = BaseProject,
  D extends WorkspaceDeps = WorkspaceDeps,
>(opts: WorkspaceKitOptions<B, L, S, D>) {
  type Data = WorkspaceData<B, L, S, P>;
  const { blankBoard, emptyLayout } = opts;

  // ---------- lookups ----------

  function requireProject(data: Data, projectId: string): P {
    return data.projects.find((p) => p.id === projectId) ?? fail(`Unknown project "${projectId}"`);
  }

  function requireBoard(data: Data, boardId: string): B {
    return data.boards[boardId] ?? fail(`Unknown board "${boardId}"`);
  }

  /** The project that lists `boardId`, if any. */
  function projectOfBoard(data: Data, boardId: string): P | undefined {
    return data.projects.find((p) => p.boardIds.includes(boardId));
  }

  /** Boards of a project in tab order. */
  function boardsOfProject(data: Data, projectId: string): B[] {
    return requireProject(data, projectId)
      .boardIds.map((id) => data.boards[id])
      .filter((b): b is B => b !== undefined);
  }

  // ---------- helpers ----------

  function updateProject(
    data: Data,
    deps: D,
    projectId: string,
    patch: (p: P) => Partial<P>,
  ): Data {
    const project = requireProject(data, projectId);
    const next: P = { ...project, ...patch(project), updatedAt: deps.now() };
    return { ...data, projects: data.projects.map((p) => (p.id === projectId ? next : p)) };
  }

  function newProjectWithBoard(deps: D, name: string, settings: S): { project: P; board: B } {
    const t = deps.now();
    const projectId = deps.newId('project');
    const board = blankBoard(deps, projectId, `${DEFAULT_BOARD_PREFIX} 1`, settings);
    return {
      project: { id: projectId, name, boardIds: [board.id], createdAt: t, updatedAt: t } as P,
      board,
    };
  }

  /** One project with one empty board — the first-run workspace. */
  function emptyWorkspaceData(deps: D, settings: S = opts.defaultSettings): Data {
    const { project, board } = newProjectWithBoard(deps, DEFAULT_PROJECT_NAME, settings);
    return {
      settings: { ...settings },
      projects: [project],
      boards: { [board.id]: board },
      layouts: { [board.id]: emptyLayout() },
    };
  }

  /**
   * Make loaded data safe to edit: drop board ids that have no board, give every project at least
   * one board, ensure at least one project, and a layout for every board. Returns the same object
   * when nothing needed fixing.
   */
  function normalizeWorkspace(data: Data, deps: D): Data {
    let changed = false;
    const boards = { ...data.boards };
    const layouts = { ...data.layouts };
    const projects = data.projects.map((p) => {
      let boardIds = p.boardIds.filter((id) => boards[id] !== undefined);
      if (boardIds.length === 0) {
        const b = blankBoard(deps, p.id, `${DEFAULT_BOARD_PREFIX} 1`, data.settings);
        boards[b.id] = b;
        boardIds = [b.id];
      }
      if (boardIds.length !== p.boardIds.length || boardIds.some((id, i) => id !== p.boardIds[i])) {
        changed = true;
        return { ...p, boardIds };
      }
      return p;
    });
    // Boards no project lists are dropped.
    const listed = new Set(projects.flatMap((p) => p.boardIds));
    for (const id of Object.keys(boards)) {
      if (!listed.has(id)) {
        delete boards[id];
        changed = true;
      }
    }
    for (const id of Object.keys(layouts)) {
      if (!listed.has(id)) {
        delete layouts[id];
        changed = true;
      }
    }
    for (const id of listed) {
      if (layouts[id] === undefined) {
        layouts[id] = emptyLayout();
        changed = true;
      }
    }
    if (projects.length === 0) return emptyWorkspaceData(deps, data.settings);
    return changed ? { ...data, projects, boards, layouts } : data;
  }

  // ---------- projects ----------

  function createProject(
    data: Data,
    deps: D,
    name?: string,
  ): { data: Data; projectId: string; boardId: string } {
    const finalName =
      name === undefined
        ? uniqueName(
            'New project',
            data.projects.map((p) => p.name),
          )
        : cleanName(name, 'Project');
    const { project, board } = newProjectWithBoard(deps, finalName, data.settings);
    return {
      data: {
        ...data,
        projects: [...data.projects, project],
        boards: { ...data.boards, [board.id]: board },
        layouts: { ...data.layouts, [board.id]: emptyLayout() },
      },
      projectId: project.id,
      boardId: board.id,
    };
  }

  function renameProject(data: Data, deps: D, projectId: string, name: string): Data {
    const n = cleanName(name, 'Project');
    if (requireProject(data, projectId).name === n) return data;
    return updateProject(data, deps, projectId, () => ({ name: n }) as Partial<P>);
  }

  /** Copy a project and all its boards (with their content and layouts); inserted after the original. */
  function duplicateProject(
    data: Data,
    deps: D,
    projectId: string,
  ): { data: Data; projectId: string } {
    const src = requireProject(data, projectId);
    const t = deps.now();
    const id = deps.newId('project');
    const boards = { ...data.boards };
    const layouts = { ...data.layouts };
    const boardIds = src.boardIds.flatMap((bid) => {
      const b = data.boards[bid];
      if (!b) return [];
      const copy: B = { ...structuredClone(b), id: deps.newId('board'), projectId: id };
      boards[copy.id] = copy;
      layouts[copy.id] = structuredClone(data.layouts[bid] ?? emptyLayout());
      return [copy.id];
    });
    const project = {
      id,
      name: uniqueName(
        `${src.name} copy`,
        data.projects.map((p) => p.name),
      ),
      boardIds,
      createdAt: t,
      updatedAt: t,
    } as P;
    const index = data.projects.indexOf(src);
    const projects = [...data.projects];
    projects.splice(index + 1, 0, project);
    return { data: { ...data, projects, boards, layouts }, projectId: id };
  }

  function deleteProject(data: Data, projectId: string): Data {
    const project = requireProject(data, projectId);
    if (data.projects.length === 1) fail('Cannot delete the only project');
    const boards = { ...data.boards };
    const layouts = { ...data.layouts };
    for (const id of project.boardIds) {
      delete boards[id];
      delete layouts[id];
    }
    return { ...data, projects: data.projects.filter((p) => p.id !== projectId), boards, layouts };
  }

  /** Move a project to `toIndex` in the sidebar order. */
  function moveProject(data: Data, projectId: string, toIndex: number): Data {
    const from = data.projects.indexOf(requireProject(data, projectId));
    if (from === toIndex) return data;
    return { ...data, projects: moveItem(data.projects, from, toIndex) };
  }

  // ---------- boards ----------

  function createBoard(
    data: Data,
    deps: D,
    projectId: string,
    name?: string,
  ): { data: Data; boardId: string } {
    const project = requireProject(data, projectId);
    const taken = boardsOfProject(data, projectId).map((b) => b.name);
    const finalName =
      name === undefined
        ? uniqueName(`${DEFAULT_BOARD_PREFIX} ${project.boardIds.length + 1}`, taken)
        : cleanName(name, 'Board');
    const board = blankBoard(deps, projectId, finalName, data.settings);
    const next = updateProject(
      data,
      deps,
      projectId,
      (p) => ({ boardIds: [...p.boardIds, board.id] }) as Partial<P>,
    );
    return {
      data: {
        ...next,
        boards: { ...data.boards, [board.id]: board },
        layouts: { ...data.layouts, [board.id]: emptyLayout() },
      },
      boardId: board.id,
    };
  }

  /** Replace one board (and optionally its layout); bumps the owning project's `updatedAt`. */
  function putBoard(data: Data, deps: D, board: B, layout?: L): Data {
    requireBoard(data, board.id);
    const project = projectOfBoard(data, board.id);
    const base = project ? updateProject(data, deps, project.id, () => ({})) : data;
    return {
      ...base,
      boards: { ...data.boards, [board.id]: board },
      layouts: layout === undefined ? data.layouts : { ...data.layouts, [board.id]: layout },
    };
  }

  function renameBoard(data: Data, deps: D, boardId: string, name: string): Data {
    const board = requireBoard(data, boardId);
    const n = cleanName(name, 'Board');
    if (board.name === n) return data;
    return putBoard(data, deps, { ...board, name: n });
  }

  /** Copy a board (all its content and layout) into the tab right after it. */
  function duplicateBoard(data: Data, deps: D, boardId: string): { data: Data; boardId: string } {
    const src = requireBoard(data, boardId);
    const project = projectOfBoard(data, boardId) ?? fail(`Board "${boardId}" is in no project`);
    const copy: B = {
      ...structuredClone(src),
      id: deps.newId('board'),
      name: uniqueName(
        `${src.name} copy`,
        boardsOfProject(data, project.id).map((b) => b.name),
      ),
    };
    const index = project.boardIds.indexOf(boardId);
    const next = updateProject(data, deps, project.id, (p) => {
      const ids = [...p.boardIds];
      ids.splice(index + 1, 0, copy.id);
      return { boardIds: ids } as Partial<P>;
    });
    return {
      data: {
        ...next,
        boards: { ...data.boards, [copy.id]: copy },
        layouts: {
          ...data.layouts,
          [copy.id]: structuredClone(data.layouts[boardId] ?? emptyLayout()),
        },
      },
      boardId: copy.id,
    };
  }

  function deleteBoard(data: Data, deps: D, boardId: string): Data {
    requireBoard(data, boardId);
    const project = projectOfBoard(data, boardId) ?? fail(`Board "${boardId}" is in no project`);
    if (project.boardIds.length === 1) {
      fail('A project needs at least one board — delete the project instead');
    }
    const next = updateProject(
      data,
      deps,
      project.id,
      (p) => ({ boardIds: p.boardIds.filter((id) => id !== boardId) }) as Partial<P>,
    );
    const boards = { ...data.boards };
    const layouts = { ...data.layouts };
    delete boards[boardId];
    delete layouts[boardId];
    return { ...next, boards, layouts };
  }

  /** Move a board to `toIndex` within its project's tabs. */
  function moveBoard(data: Data, deps: D, boardId: string, toIndex: number): Data {
    requireBoard(data, boardId);
    const project = projectOfBoard(data, boardId) ?? fail(`Board "${boardId}" is in no project`);
    const from = project.boardIds.indexOf(boardId);
    if (from === toIndex) return data;
    return updateProject(
      data,
      deps,
      project.id,
      (p) => ({ boardIds: moveItem(p.boardIds, from, toIndex) }) as Partial<P>,
    );
  }

  return {
    updateProject,
    requireProject,
    requireBoard,
    projectOfBoard,
    boardsOfProject,
    emptyWorkspaceData,
    normalizeWorkspace,
    createProject,
    renameProject,
    duplicateProject,
    deleteProject,
    moveProject,
    createBoard,
    putBoard,
    renameBoard,
    duplicateBoard,
    deleteBoard,
    moveBoard,
  };
}

export type WorkspaceKit<
  B extends BaseBoard,
  L,
  S,
  P extends BaseProject = BaseProject,
  D extends WorkspaceDeps = WorkspaceDeps,
> = ReturnType<typeof createWorkspaceKit<B, L, S, P, D>>;
