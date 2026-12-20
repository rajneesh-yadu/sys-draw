/**
 * Applies `?problem=...&mode=...&start=...` or `?lesson=...` deep links to SysDraw on mount.
 * Idempotent: reuses an existing board for the same problem/mode or lesson when already open.
 */
import { parseSysDrawDeepLink } from '@repo/platform';
import { loadLessonBoard, setBoardMode } from '@/modes';
import { findProblem, startProblem } from '@/problems';
import { registry } from '@/registry';
import type { BoardStore, WorkspaceStore } from '@/store';

export function applySysDrawDeepLink(
  search: string,
  workspace: WorkspaceStore,
  board: BoardStore,
): boolean {
  const link = parseSysDrawDeepLink(search);
  if (!link) return false;

  if (link.kind === 'problem') {
    const problem = findProblem(registry, link.problemId);
    if (!problem) return false;
    const slug = problem.id.replace(/^problem\./, '');
    const targetBoardId = `board_${slug}-${link.mode}-${link.start}`;
    const existing = workspace.getState().data.boards[targetBoardId];
    if (existing) {
      workspace.getState().openBoard(existing.id);
      return true;
    }
    const res = startProblem(workspace, problem, {
      mode: link.mode,
      start: link.start,
      boardId: targetBoardId,
      name:
        link.start === 'reference'
          ? `${problem.title} · Reference`
          : link.start === 'debug'
            ? `${problem.title} · Debug`
            : `${problem.title} · ${link.mode}`,
    });
    return res.ok;
  }

  const lesson = registry.get(link.lessonId, 'lesson');
  if (!lesson) return false;
  const lessonBoardName = `Learn: ${lesson.title}`;
  const existing = Object.values(workspace.getState().data.boards).find(
    (b) => b.name === lessonBoardName,
  );
  if (existing) {
    workspace.getState().openBoard(existing.id);
    setBoardMode(workspace, 'learn', existing.id);
    return true;
  }

  const created = workspace.getState().createBoard(undefined, lessonBoardName);
  if (!created.ok) return false;
  setBoardMode(workspace, 'learn', created.boardId);
  if (lesson.board) {
    loadLessonBoard(board, lesson);
  }
  return true;
}
