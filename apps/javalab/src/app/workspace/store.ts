/**
 * The JavaLab workspace store (Zustand, vanilla): all projects and code boards, the active board,
 * and the save status. Every edit goes through the core `workspaceKit`, so untouched boards keep
 * their identity and autosave writes only what changed.
 */
import {
  CommandError,
  executeCommand,
  pushHistory,
  redoStep,
  undoStep,
  WorkspaceError,
  type DispatchResult,
  type HistoryEntry,
} from '@repo/platform';
import type { Draft } from 'immer';
import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  defaultDeps,
  workspaceKit as kit,
  type CodeBoard,
  type DiagramLayout,
  type ShellLayout,
  type JavaLabData,
  type JavaVersion,
  type FollowUp,
  type LldProblem,
  type ModeId,
  type Practice,
  type PracticeSet,
  type ProblemProgress,
  type SourceFile,
  type TestResult,
  type TraceRef,
  type WorkspaceDeps,
} from '@/core';
import {
  formatJava,
  newFileContent,
  packageOf,
  pathProblem,
  renameTypeInFile,
  setPackage,
  toggleBreakpoint,
  typeNameOf,
} from '@/editor';
import { editCode, ModelSession, type DiagramEdit } from '@/model';
import { PRACTICE_KIND_OF_MODE } from '@/modes';
import { isStarterCode, newProgress, problemBoardFiles } from '@/problems';

/** Fields of a ShellLayout to change; `undefined` resets one to its default. */
export type ShellLayoutPatch = { [K in keyof ShellLayout]?: ShellLayout[K] | undefined };

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'error' | 'off';

/** Undo history of one board (in memory only, not saved). */
export interface BoardHistory {
  past: HistoryEntry[];
  future: HistoryEntry[];
  /** Last typing edit, so keystrokes within `TYPING_MERGE_MS` merge into one undo step. */
  lastEdit?: { key: string; at: number } | undefined;
}

/** Typing pauses shorter than this merge into the same undo step. */
export const TYPING_MERGE_MS = 1000;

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
  /** New board in the active project holding these files (e.g. a trace's code); it becomes active. */
  createBoardFromFiles(name: string, files: readonly SourceFile[]): DispatchResult;
  /** Undo history per board id. */
  history: Record<string, BoardHistory>;
  /** Typing: undoable, and edits close together in time merge into one undo step. */
  setFileContent(boardId: string, path: string, content: string): DispatchResult;
  /** New file; `content` defaults to a package line and an empty public class. */
  addFile(boardId: string, path: string, content?: string): DispatchResult;
  /**
   * Rename or move a file. The type declared in it is renamed and its package line updated
   * (references in other files are not — they show errors until fixed). Breakpoints follow.
   */
  renameFile(boardId: string, from: string, to: string): DispatchResult;
  deleteFile(boardId: string, path: string): DispatchResult;
  /** Format on save (one undo step; no-op when already formatted). */
  formatFile(boardId: string, path: string): DispatchResult;
  /** Breakpoints are not part of undo history. */
  toggleBreakpoint(boardId: string, file: string, line: number): DispatchResult;
  undo(boardId?: string): DispatchResult;
  redo(boardId?: string): DispatchResult;
  setJavaVersion(boardId: string, version: JavaVersion): DispatchResult;
  /**
   * Merge entries into a board's diagram layout (box positions, collapsed). Not undoable: the
   * layout is a view setting, not code. Unchanged entries leave the state untouched.
   */
  updateLayout(boardId: string, patch: DiagramLayout): DispatchResult;
  /**
   * Merge fields into a board's workspace layout (J22: docks, split, drawer tabs). A key set to
   * `undefined` is removed (back to the default). Not undoable; unchanged values leave the state
   * untouched.
   */
  setShellLayout(boardId: string, patch: ShellLayoutPatch): DispatchResult;
  /**
   * An edit made in the class diagram (J07): turned into minimal code edits, confirmed by a
   * re-parse, and stored as one undoable command. Refused edits change nothing.
   */
  editFromDiagram(boardId: string, edit: DiagramEdit): DispatchResult;
  /**
   * Remember the board's latest run (J10): the trace's ref and/or the test results. Not undoable:
   * run results are not code. Fields left out keep their value.
   */
  recordRun(
    boardId: string,
    run: { lastTrace?: TraceRef; lastTests?: TestResult[] },
  ): DispatchResult;
  /**
   * New board for an LLD problem (J15) in the active project: the starter code and visible tests,
   * Guided LLD mode, fresh progress with these answers. `confirmed` = the answers were reviewed
   * on the start screen (counts as clarified before coding). The board becomes active.
   */
  startProblem(
    problem: LldProblem,
    answers: readonly string[],
    confirmed: boolean,
    /** 'guided-lld' (default) or 'interview' (J20). */
    mode?: 'guided-lld' | 'interview',
  ): DispatchResult;
  /**
   * Switch a board's mode (J20). Guided LLD and Interview need a problem board; Learn, Predict,
   * Debug and Refactor need a practice board of their kind; Sandbox works on any board.
   * Not undoable: the mode is not code.
   */
  setMode(boardId: string, mode: ModeId): DispatchResult;
  /**
   * New practice board (J20) in the active project: these files, this mode, a fresh `practice`
   * record (`lessonId` too for a lesson). The board becomes active.
   */
  startPractice(input: {
    name: string;
    mode: ModeId;
    kind: Practice['kind'];
    id: string;
    files: readonly SourceFile[];
    /** Predict: the practice set the question opens (J21). */
    set?: PracticeSet;
  }): DispatchResult;
  /**
   * Put another practice item on an existing board (Predict's "Next question"): files, name and
   * practice are replaced, undo history, breakpoints and the last run are cleared.
   */
  loadPractice(
    boardId: string,
    input: {
      name: string;
      kind: Practice['kind'];
      id: string;
      files: readonly SourceFile[];
      /** A new practice set (J21); absent = keep the current set when `id` is one of its questions. */
      set?: PracticeSet;
    },
  ): DispatchResult;
  /** Change a practice board's progress. Not undoable: progress is not code. */
  updatePractice(boardId: string, update: (p: Practice) => Practice): DispatchResult;
  /** Change a problem board's progress. Not undoable: progress is not code. */
  updateProblem(boardId: string, update: (p: ProblemProgress) => ProblemProgress): DispatchResult;
  /**
   * Confirm the clarifying answers: 'before-coding' while the code is still the starter, else
   * 'after-coding' (a first 'before-coding' is kept).
   */
  confirmAnswers(boardId: string, problem: LldProblem, answers: readonly string[]): DispatchResult;
  /**
   * Start a follow-up: snapshot the code just before (the rubric diffs against it), then add the
   * follow-up's tests to the board. Not undoable (undo would desynchronise the snapshot).
   */
  startFollowUp(boardId: string, followUp: FollowUp): DispatchResult;
  setSaveState(state: SaveState, error?: string): void;
}

export type WorkspaceStore = StoreApi<WorkspaceState>;

const ok: DispatchResult = { ok: true };

/** Board names are at most 120 characters (a quiz prompt can be longer). */
const cleanBoardName = (name: string) => {
  const one = name.replace(/\s+/g, ' ').trim();
  return one.length > 120 ? `${one.slice(0, 117)}…` : one || 'Practice';
};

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

export function canUndo(s: WorkspaceState, boardId = s.activeBoardId): boolean {
  return (s.history[boardId]?.past.length ?? 0) > 0;
}
export function canRedo(s: WorkspaceState, boardId = s.activeBoardId): boolean {
  return (s.history[boardId]?.future.length ?? 0) > 0;
}

const EMPTY_HISTORY: BoardHistory = { past: [], future: [] };

function fileIndex(board: Draft<CodeBoard>, path: string): number {
  const i = board.files.findIndex((f) => f.path === path);
  if (i === -1) throw new CommandError(`No file "${path}" in this board`);
  return i;
}

export function createWorkspaceStore(
  initial: { data: JavaLabData; activeBoardId: string },
  deps: WorkspaceDeps = defaultDeps,
  /** Milliseconds clock for merging typing into undo steps (tests pass a fake). */
  clock: () => number = Date.now,
): WorkspaceStore {
  return createStore<WorkspaceState>()((set, get) => {
    const putBoard = (board: CodeBoard) => set({ data: kit.putBoard(get().data, deps, board) });

    /**
     * Run an undoable command on one board. With `mergeKey`, a command that follows another with
     * the same key within TYPING_MERGE_MS joins its undo step instead of adding one.
     */
    const command = (
      boardId: string,
      label: string,
      apply: (draft: Draft<CodeBoard>) => void,
      mergeKey?: string,
    ): DispatchResult => {
      let board: CodeBoard;
      try {
        board = kit.requireBoard(get().data, boardId);
      } catch (e) {
        if (e instanceof WorkspaceError) return { ok: false, reason: e.message };
        throw e;
      }
      const r = executeCommand(board, apply, label);
      if (!r.ok) return r;
      if (!r.entry) return ok;
      const h = get().history[boardId] ?? EMPTY_HISTORY;
      const now = clock();
      const prev = h.past[h.past.length - 1];
      const merge =
        mergeKey !== undefined &&
        prev !== undefined &&
        h.lastEdit?.key === mergeKey &&
        now - h.lastEdit.at < TYPING_MERGE_MS;
      const past = merge
        ? [
            ...h.past.slice(0, -1),
            {
              label: prev.label,
              patches: [...prev.patches, ...r.entry.patches],
              inverse: [...r.entry.inverse, ...prev.inverse],
            },
          ]
        : pushHistory(h.past, r.entry);
      set({
        data: kit.putBoard(get().data, deps, r.doc),
        history: {
          ...get().history,
          [boardId]: {
            past,
            future: [],
            lastEdit: mergeKey === undefined ? undefined : { key: mergeKey, at: now },
          },
        },
      });
      return ok;
    };

    // One parser cache per board, so diagram edits re-parse only the files they touch.
    const sessions = new Map<string, ModelSession>();
    const sessionFor = (boardId: string) => {
      let session = sessions.get(boardId);
      if (!session) {
        session = new ModelSession();
        sessions.set(boardId, session);
      }
      return session;
    };

    const travel = (boardId: string, dir: 'undo' | 'redo'): DispatchResult => {
      const h = get().history[boardId] ?? EMPTY_HISTORY;
      return attempt(() => {
        const board = kit.requireBoard(get().data, boardId);
        const step = (dir === 'undo' ? undoStep : redoStep)({ doc: board, ...h });
        if (!step) return;
        set({
          data: kit.putBoard(get().data, deps, step.doc),
          history: { ...get().history, [boardId]: { past: step.past, future: step.future } },
        });
      });
    };

    return {
      data: initial.data,
      activeBoardId: initial.activeBoardId,
      saveState: 'saved',
      history: {},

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
      createBoardFromFiles(name, files) {
        return attempt(() => {
          const pid = activeBoard(get()).projectId;
          const r = kit.createBoard(get().data, deps, pid, name);
          const board = kit.requireBoard(r.data, r.boardId);
          set({
            data: kit.putBoard(r.data, deps, { ...board, files: files.map((f) => ({ ...f })) }),
            activeBoardId: r.boardId,
          });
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
        return command(
          boardId,
          `Edit ${path}`,
          (b) => {
            const f = b.files[fileIndex(b, path)]!;
            if (f.content !== content) f.content = content;
          },
          `edit:${path}`,
        );
      },
      addFile(boardId, path, content) {
        return command(boardId, `Add ${path}`, (b) => {
          const problem = pathProblem(
            path,
            b.files.map((f) => f.path),
          );
          if (problem) throw new CommandError(problem);
          b.files.push({ path, content: content ?? newFileContent(path) });
        });
      },
      renameFile(boardId, from, to) {
        if (from === to) return ok;
        return command(boardId, `Rename ${from} → ${to}`, (b) => {
          const i = fileIndex(b, from);
          const others = b.files.filter((f) => f.path !== from).map((f) => f.path);
          const problem = pathProblem(to, others);
          if (problem) throw new CommandError(problem);
          const f = b.files[i]!;
          let content = renameTypeInFile(f.content, typeNameOf(from), typeNameOf(to));
          if (packageOf(from) !== packageOf(to)) content = setPackage(content, packageOf(to));
          b.files[i] = { path: to, content };
          for (const bp of b.breakpoints) if (bp.file === from) bp.file = to;
        });
      },
      deleteFile(boardId, path) {
        return command(boardId, `Delete ${path}`, (b) => {
          b.files.splice(fileIndex(b, path), 1);
          b.breakpoints = b.breakpoints.filter((bp) => bp.file !== path);
        });
      },
      formatFile(boardId, path) {
        return command(boardId, `Format ${path}`, (b) => {
          const f = b.files[fileIndex(b, path)]!;
          const formatted = formatJava(f.content);
          if (formatted !== f.content) f.content = formatted;
        });
      },
      toggleBreakpoint(boardId, file, line) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          if (!board.files.some((f) => f.path === file)) {
            throw new WorkspaceError(`No file "${file}" in this board`);
          }
          putBoard({ ...board, breakpoints: toggleBreakpoint(board.breakpoints, file, line) });
        });
      },
      undo(boardId) {
        return travel(boardId ?? get().activeBoardId, 'undo');
      },
      redo(boardId) {
        return travel(boardId ?? get().activeBoardId, 'redo');
      },
      recordRun(boardId, run) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          putBoard({
            ...board,
            ...(run.lastTrace ? { lastTrace: run.lastTrace } : {}),
            ...(run.lastTests ? { lastTests: run.lastTests } : {}),
          });
        });
      },
      setJavaVersion(boardId, version) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          if (board.javaVersion !== version) putBoard({ ...board, javaVersion: version });
        });
      },
      updateLayout(boardId, patch) {
        return attempt(() => {
          const data = get().data;
          const board = kit.requireBoard(data, boardId);
          const current = data.layouts[boardId] ?? {};
          const next = { ...current };
          let changed = false;
          for (const [fqn, entry] of Object.entries(patch)) {
            const old = current[fqn];
            if (
              old?.x === entry.x &&
              old.y === entry.y &&
              (old.collapsed ?? false) === (entry.collapsed ?? false)
            ) {
              continue;
            }
            next[fqn] = entry;
            changed = true;
          }
          if (changed) set({ data: kit.putBoard(data, deps, board, next) });
        });
      },
      setShellLayout(boardId, patch) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          const next: Record<string, unknown> = { ...board.shell };
          let changed = false;
          for (const [key, value] of Object.entries(patch)) {
            const same = JSON.stringify(next[key]) === JSON.stringify(value);
            if (same) continue;
            if (value === undefined) delete next[key];
            else next[key] = value;
            changed = true;
          }
          if (changed) putBoard({ ...board, shell: next as ShellLayout });
        });
      },
      editFromDiagram(boardId, edit) {
        let board: CodeBoard;
        try {
          board = kit.requireBoard(get().data, boardId);
        } catch (e) {
          if (e instanceof WorkspaceError) return { ok: false, reason: e.message };
          throw e;
        }
        const r = editCode(board.files, edit, { session: sessionFor(boardId) });
        if (!r.ok) return { ok: false, reason: r.reason };
        if (r.changed.length === 0 && r.created.length === 0) return ok;
        const content = new Map(r.files.map((f) => [f.path, f.content]));
        return command(boardId, r.label, (b) => {
          for (const f of b.files) {
            const next = content.get(f.path);
            if (next !== undefined && next !== f.content) f.content = next;
          }
          for (const path of r.created) b.files.push({ path, content: content.get(path)! });
        });
      },
      startProblem(problem, answers, confirmed, mode = 'guided-lld') {
        return attempt(() => {
          const pid = activeBoard(get()).projectId;
          const name = mode === 'interview' ? `Interview: ${problem.title}` : problem.title;
          const r = kit.createBoard(get().data, deps, pid, name);
          const board = kit.requireBoard(r.data, r.boardId);
          const progress = newProgress(problem, deps.now(), answers);
          set({
            data: kit.putBoard(r.data, deps, {
              ...board,
              files: problemBoardFiles(problem),
              mode,
              problemId: problem.id,
              problem: confirmed ? { ...progress, clarified: 'before-coding' } : progress,
            }),
            activeBoardId: r.boardId,
          });
        });
      },
      setMode(boardId, mode) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          if (board.mode === mode) return;
          if ((mode === 'guided-lld' || mode === 'interview') && !board.problem) {
            throw new WorkspaceError('Guided LLD and Interview need an LLD problem board');
          }
          const kinds = PRACTICE_KIND_OF_MODE[mode];
          if (kinds && !(board.practice && kinds.includes(board.practice.kind))) {
            throw new WorkspaceError(`This board has nothing to practise in ${mode} mode`);
          }
          putBoard({ ...board, mode });
        });
      },
      startPractice({ name, mode, kind, id, files, set: newSet }) {
        return attempt(() => {
          const pid = activeBoard(get()).projectId;
          const r = kit.createBoard(get().data, deps, pid, cleanBoardName(name));
          const board = kit.requireBoard(r.data, r.boardId);
          set({
            data: kit.putBoard(r.data, deps, {
              ...board,
              files: files.map((f) => ({ ...f })),
              mode,
              ...(kind === 'lesson' ? { lessonId: id } : {}),
              practice: {
                kind,
                id,
                startedAt: deps.now(),
                answers: {},
                hints: 0,
                ...(newSet ? { set: newSet } : {}),
              },
            }),
            activeBoardId: r.boardId,
          });
        });
      },
      loadPractice(boardId, { name, kind, id, files, set: newSet }) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          const rest = { ...board };
          delete rest.lastTrace;
          delete rest.lastTests;
          delete rest.lessonId;
          // A question of the current set keeps the set; any other question leaves it.
          const kept =
            newSet ?? (board.practice?.set?.ids.includes(id) ? board.practice.set : undefined);
          const renamed = kit.renameBoard(get().data, deps, boardId, cleanBoardName(name));
          set({
            data: kit.putBoard(renamed, deps, {
              ...rest,
              name: kit.requireBoard(renamed, boardId).name,
              files: files.map((f) => ({ ...f })),
              breakpoints: [],
              ...(kind === 'lesson' ? { lessonId: id } : {}),
              practice: {
                kind,
                id,
                startedAt: deps.now(),
                answers: {},
                hints: 0,
                ...(kept ? { set: kept } : {}),
              },
            }),
            history: { ...get().history, [boardId]: { past: [], future: [] } },
          });
        });
      },
      updatePractice(boardId, update) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          if (!board.practice) throw new WorkspaceError('This board is not a practice board');
          const next = update(board.practice);
          if (next !== board.practice) putBoard({ ...board, practice: next });
        });
      },
      updateProblem(boardId, update) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          if (!board.problem) throw new WorkspaceError('This board is not an LLD problem board');
          const next = update(board.problem);
          if (next !== board.problem) putBoard({ ...board, problem: next });
        });
      },
      confirmAnswers(boardId, problem, answers) {
        const board = get().data.boards[boardId];
        const before = board ? isStarterCode(problem, board.files) : false;
        return get().updateProblem(boardId, (p) => ({
          ...p,
          answers: [...answers],
          clarified: p.clarified === 'before-coding' || before ? 'before-coding' : 'after-coding',
        }));
      },
      startFollowUp(boardId, followUp) {
        return attempt(() => {
          const board = kit.requireBoard(get().data, boardId);
          const progress = board.problem;
          if (!progress) throw new WorkspaceError('This board is not an LLD problem board');
          if (progress.followUps.some((f) => f.id === followUp.id)) {
            throw new WorkspaceError(`Follow-up "${followUp.title}" has already started`);
          }
          const at = deps.now();
          const snapshot = {
            id: `snapshot-${board.snapshots.length + 1}`,
            label: `Before follow-up: ${followUp.title}`,
            at,
            files: board.files.map((f) => ({ ...f })),
          };
          const have = new Set(board.files.map((f) => f.path));
          putBoard({
            ...board,
            files: [
              ...board.files,
              ...followUp.tests.filter((t) => !have.has(t.path)).map((t) => ({ ...t })),
            ],
            snapshots: [...board.snapshots, snapshot],
            problem: {
              ...progress,
              currentStep: 'extend',
              followUps: [
                ...progress.followUps,
                { id: followUp.id, startedAt: at, snapshotId: snapshot.id },
              ],
            },
          });
        });
      },
      setSaveState(saveState, error) {
        set({ saveState, saveError: error });
      },
    };
  });
}
