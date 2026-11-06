/**
 * Workspace data and its pure operations: projects, boards (tabs), snapshots, import merge.
 * Every op returns a new `WorkspaceData` and leaves untouched boards/layouts as the same objects,
 * so persistence can save only what changed (reference comparison). Ops throw `WorkspaceError`.
 * Projects and tabs are the shared platform workspace kit (M01) bound to SysDraw boards here.
 */
import {
  cleanName,
  createWorkspaceKit,
  DEFAULT_BOARD_PREFIX,
  DEFAULT_PROJECT_NAME,
  uniqueName,
  workspaceFail as fail,
  WorkspaceError,
  type WorkspaceData as PlatformWorkspaceData,
} from '@repo/platform';
import {
  DEFAULT_USER_SETTINGS,
  type Board,
  type Graph,
  type IdKind,
  type Project,
  type ProviderId,
  type Snapshot,
  type UserSettings,
} from '@/core';
import { defaultScenario, type BoardLayout } from './types';

export type WorkspaceData = PlatformWorkspaceData<Board, BoardLayout, UserSettings, Project>;

export interface WorkspaceDeps {
  newId: (kind: IdKind) => string;
  /** ISO-8601 timestamp. */
  now: () => string;
}

export { DEFAULT_BOARD_PREFIX, DEFAULT_PROJECT_NAME, uniqueName, WorkspaceError };

function emptyLayout(): BoardLayout {
  return { groupFrames: {} };
}

/** A fresh, empty board (not yet added to any project). */
export function newBoard(
  deps: WorkspaceDeps,
  projectId: string,
  name: string,
  providerId: ProviderId = 'generic',
): Board {
  return {
    id: deps.newId('board'),
    projectId,
    name,
    kind: 'system',
    providerId,
    mode: 'sandbox',
    graph: { nodes: [], edges: [], groups: [] },
    scenario: defaultScenario(),
    snapshots: [],
  };
}

const kit = createWorkspaceKit<Board, BoardLayout, UserSettings, Project, WorkspaceDeps>({
  blankBoard: (deps, projectId, name, settings) =>
    newBoard(deps, projectId, name, settings.defaultProviderId),
  emptyLayout,
  defaultSettings: DEFAULT_USER_SETTINGS,
});

export const {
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
} = kit;
const { updateProject } = kit;

// ---------- snapshots ----------

/** Save the board's current graph as a named snapshot (newest last). */
export function addSnapshot(
  data: WorkspaceData,
  deps: WorkspaceDeps,
  boardId: string,
  label?: string,
): { data: WorkspaceData; snapshotId: string } {
  const board = requireBoard(data, boardId);
  const finalLabel =
    label === undefined || label.trim() === ''
      ? uniqueName(
          `Snapshot ${board.snapshots.length + 1}`,
          board.snapshots.map((s) => s.label),
        )
      : cleanName(label, 'Snapshot');
  const snap: Snapshot = {
    id: deps.newId('snapshot'),
    label: finalLabel,
    at: deps.now(),
    graph: structuredClone(board.graph),
  };
  return {
    data: putBoard(data, deps, { ...board, snapshots: [...board.snapshots, snap] }),
    snapshotId: snap.id,
  };
}

export function requireSnapshot(board: Board, snapshotId: string): Snapshot {
  return (
    board.snapshots.find((s) => s.id === snapshotId) ?? fail(`Unknown snapshot "${snapshotId}"`)
  );
}

export function deleteSnapshot(
  data: WorkspaceData,
  deps: WorkspaceDeps,
  boardId: string,
  snapshotId: string,
): WorkspaceData {
  const board = requireBoard(data, boardId);
  requireSnapshot(board, snapshotId);
  return putBoard(data, deps, {
    ...board,
    snapshots: board.snapshots.filter((s) => s.id !== snapshotId),
  });
}

export interface GraphDiff {
  added: number;
  removed: number;
  changed: number;
  /** added + removed + changed */
  total: number;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  }
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const ka = Object.keys(ra).filter((k) => ra[k] !== undefined);
  const kb = Object.keys(rb).filter((k) => rb[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => deepEqual(ra[k], rb[k]));
}

/**
 * How many nodes, edges and groups differ going from `from` to `to`, matched by id.
 * `added` = in `to` only, `removed` = in `from` only, `changed` = same id, different content.
 */
export function graphDiff(from: Graph, to: Graph): GraphDiff {
  let added = 0;
  let removed = 0;
  let changed = 0;
  const lists = [
    [from.nodes, to.nodes],
    [from.edges, to.edges],
    [from.groups, to.groups],
  ] as const;
  for (const [a, b] of lists) {
    const before = new Map<string, unknown>(a.map((x) => [x.id, x]));
    const after = new Map<string, unknown>(b.map((x) => [x.id, x]));
    for (const [id, x] of after) {
      if (!before.has(id)) added++;
      else if (!deepEqual(before.get(id), x)) changed++;
    }
    for (const id of before.keys()) if (!after.has(id)) removed++;
  }
  return { added, removed, changed, total: added + removed + changed };
}

// ---------- import ----------

export interface ImportedBoards {
  boards: readonly Board[];
  layouts: Readonly<Record<string, BoardLayout>>;
}

export interface ImportedProjects extends ImportedBoards {
  projects: readonly Project[];
}

function takenIds(data: WorkspaceData): Set<string> {
  return new Set([...data.projects.map((p) => p.id), ...Object.keys(data.boards)]);
}

/** Keep `id` if it is free, else mint a new one. Records the id as taken. */
function claimId(taken: Set<string>, id: string, kind: IdKind, deps: WorkspaceDeps): string {
  let out = id;
  while (taken.has(out)) out = deps.newId(kind);
  taken.add(out);
  return out;
}

/**
 * Add boards to the end of `projectId`'s tabs. Board ids are kept when free (so a re-import on a
 * fresh profile is identical) and re-minted on collision; names are made unique in the project.
 */
export function importBoards(
  data: WorkspaceData,
  deps: WorkspaceDeps,
  incoming: ImportedBoards,
  projectId: string,
): { data: WorkspaceData; boardIds: string[] } {
  requireProject(data, projectId);
  const taken = takenIds(data);
  const names = boardsOfProject(data, projectId).map((b) => b.name);
  const boards = { ...data.boards };
  const layouts = { ...data.layouts };
  const ids: string[] = [];
  for (const b of incoming.boards) {
    const id = claimId(taken, b.id, 'board', deps);
    const name = uniqueName(b.name, names);
    names.push(name);
    boards[id] = { ...structuredClone(b), id, projectId, name };
    layouts[id] = structuredClone(incoming.layouts[b.id] ?? emptyLayout());
    ids.push(id);
  }
  const next = updateProject(data, deps, projectId, (p) => ({ boardIds: [...p.boardIds, ...ids] }));
  return { data: { ...next, boards, layouts }, boardIds: ids };
}

/** Add whole projects (with their boards) after the existing ones. Ids kept when free. */
export function importProjects(
  data: WorkspaceData,
  deps: WorkspaceDeps,
  incoming: ImportedProjects,
): { data: WorkspaceData; projectIds: string[]; boardIds: string[] } {
  const taken = takenIds(data);
  const byId = new Map(incoming.boards.map((b) => [b.id, b]));
  const projectNames = data.projects.map((p) => p.name);
  const boards = { ...data.boards };
  const layouts = { ...data.layouts };
  const projects = [...data.projects];
  const projectIds: string[] = [];
  const allBoardIds: string[] = [];
  const t = deps.now();
  for (const p of incoming.projects) {
    const pid = claimId(taken, p.id, 'project', deps);
    const boardIds: string[] = [];
    for (const oldId of p.boardIds) {
      const b = byId.get(oldId);
      if (!b) continue;
      const bid = claimId(taken, b.id, 'board', deps);
      boards[bid] = { ...structuredClone(b), id: bid, projectId: pid };
      layouts[bid] = structuredClone(incoming.layouts[oldId] ?? emptyLayout());
      boardIds.push(bid);
    }
    const name = uniqueName(p.name, projectNames);
    projectNames.push(name);
    projects.push({ ...p, id: pid, name, boardIds, updatedAt: t });
    projectIds.push(pid);
    allBoardIds.push(...boardIds);
  }
  const next = normalizeWorkspace({ ...data, projects, boards, layouts }, deps);
  return { data: next, projectIds, boardIds: allBoardIds };
}
