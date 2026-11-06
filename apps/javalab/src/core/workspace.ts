/**
 * JavaLab's workspace: the platform projects/tabs kit bound to code boards, plus pure conversions
 * between the in-memory `WorkspaceData` and what platform persistence stores (one workspace
 * document + one row per board with its diagram layout). No I/O here — app/ does the saving.
 */
import {
  createWorkspaceKit,
  safeParseReadable,
  type StorageWrite,
  type StoredBoard,
  type StoredUi,
  type StoredWorkspace,
  type WorkspaceData,
  type WorkspaceDeps,
} from '@repo/platform';
import {
  CodeBoardSchema,
  DEFAULT_SETTINGS,
  DiagramLayoutSchema,
  WorkspaceDocSchema,
  type CodeBoard,
  type DiagramLayout,
  type Project,
  type Settings,
  type SourceFile,
} from './schemas';
import { CURRENT_SCHEMA_VERSION, migrateWorkspaceDoc } from './migrations';

export type JavaLabData = WorkspaceData<CodeBoard, DiagramLayout, Settings, Project>;
export type { WorkspaceDeps };

/** Platform storage scope of JavaLab's workspace inside the shared database. */
export const STORAGE_SCOPE = 'javalab';

export const STARTER_FILE: SourceFile = {
  path: 'Main.java',
  content: [
    'public class Main {',
    '    public static void main(String[] args) {',
    '        System.out.println("Hello, JavaLab!");',
    '    }',
    '}',
    '',
  ].join('\n'),
};

/** A new sandbox board with one runnable `Main.java`. */
export function blankCodeBoard(
  deps: WorkspaceDeps,
  projectId: string,
  name: string,
  settings: Settings,
): CodeBoard {
  return {
    id: deps.newId('board'),
    projectId,
    kind: 'code',
    name,
    javaVersion: settings.defaultJavaVersion,
    files: [{ ...STARTER_FILE }],
    mode: 'sandbox',
    breakpoints: [],
    snapshots: [],
  };
}

export const workspaceKit = createWorkspaceKit<CodeBoard, DiagramLayout, Settings, Project>({
  blankBoard: blankCodeBoard,
  emptyLayout: () => ({}),
  defaultSettings: DEFAULT_SETTINGS,
});

/** Random ids like `board_3f9c2a1b`. */
export const defaultDeps: WorkspaceDeps = {
  newId: (kind) => `${kind}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
  now: () => new Date().toISOString(),
};

// ---------- stored <-> in-memory ----------

export interface DecodedWorkspace {
  data: JavaLabData;
  activeBoardId: string;
  /** Human-readable problems found while loading (the originals are in `backups`). */
  warnings: string[];
  /** Raw data that could not be used as-is; the caller keeps a copy before rewriting. */
  backups: { raw: unknown; reason: string }[];
  /** True when what is stored differs from `data` (first run, migration, repair). */
  rewrite: boolean;
}

/** Turn what persistence read into safe, editable data. Never throws on bad rows. */
export function decodeWorkspace(
  stored: StoredWorkspace | null,
  deps: WorkspaceDeps = defaultDeps,
): DecodedWorkspace {
  if (stored === null) {
    const data = workspaceKit.emptyWorkspaceData(deps);
    return { data, activeBoardId: firstBoardId(data), warnings: [], backups: [], rewrite: true };
  }
  const warnings: string[] = [];
  const backups: DecodedWorkspace['backups'] = [];
  let rewrite = false;

  let settings: Settings = DEFAULT_SETTINGS;
  let projects: Project[] = [];
  try {
    const migrated = migrateWorkspaceDoc(stored.workspace);
    if (migrated.applied.length > 0) rewrite = true;
    const doc = safeParseReadable(WorkspaceDocSchema, migrated.doc);
    if (doc.ok) {
      settings = doc.value.settings;
      projects = doc.value.projects;
    } else {
      warnings.push(`Workspace could not be read: ${doc.errors.join('; ')}`);
      backups.push({ raw: stored, reason: 'invalid JavaLab workspace document' });
      rewrite = true;
    }
  } catch (e) {
    warnings.push(e instanceof Error ? e.message : String(e));
    backups.push({ raw: stored, reason: 'JavaLab workspace could not be migrated' });
    rewrite = true;
  }

  const boards: Record<string, CodeBoard> = {};
  const layouts: Record<string, DiagramLayout> = {};
  for (const row of stored.boards) {
    const board = safeParseReadable(CodeBoardSchema, row.board);
    if (!board.ok) {
      warnings.push(`Board "${row.id}" skipped: ${board.errors.join('; ')}`);
      backups.push({ raw: row, reason: `invalid code board "${row.id}"` });
      rewrite = true;
      continue;
    }
    boards[board.value.id] = board.value;
    const layout = safeParseReadable(DiagramLayoutSchema, row.layout ?? {});
    layouts[board.value.id] = layout.ok ? layout.value : {};
    if (!layout.ok) rewrite = true;
  }

  const loaded: JavaLabData = { settings, projects, boards, layouts };
  const data = workspaceKit.normalizeWorkspace(loaded, deps);
  if (data !== loaded) rewrite = true;
  const wanted = stored.ui?.activeBoardId;
  const activeBoardId = wanted && data.boards[wanted] ? wanted : firstBoardId(data);
  return { data, activeBoardId, warnings, backups, rewrite };
}

export function firstBoardId(data: JavaLabData): string {
  const id = data.projects[0]?.boardIds[0];
  if (id === undefined) throw new Error('Workspace has no boards');
  return id;
}

function workspaceDoc(data: JavaLabData): Record<string, unknown> {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: data.settings,
    projects: data.projects,
  };
}

function row(data: JavaLabData, id: string): StoredBoard {
  return { id, board: data.boards[id], layout: data.layouts[id] ?? {} };
}

/** Everything, for `replaceAll` (first run, after a migration or repair). */
export function encodeWorkspace(
  data: JavaLabData,
  ui: StoredUi,
): StoredWorkspace & { ui: StoredUi } {
  return {
    workspace: workspaceDoc(data),
    boards: Object.keys(data.boards).map((id) => row(data, id)),
    ui,
  };
}

/** Only what changed between two states (boards compared by reference), for `write`. */
export function encodeChanges(prev: JavaLabData, next: JavaLabData, ui: StoredUi): StorageWrite {
  const put: StoredBoard[] = [];
  for (const id of Object.keys(next.boards)) {
    if (next.boards[id] !== prev.boards[id] || next.layouts[id] !== prev.layouts[id]) {
      put.push(row(next, id));
    }
  }
  const remove = Object.keys(prev.boards).filter((id) => next.boards[id] === undefined);
  return { workspace: workspaceDoc(next), put, remove, ui };
}
