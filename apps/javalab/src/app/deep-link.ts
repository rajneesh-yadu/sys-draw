/**
 * Applies `?lld=...&start=reference|practice`, `?lesson=...`, `?pattern=...`, or `?quiz=...`
 * deep links to JavaLab on mount. Idempotent: reuses existing boards when already present.
 */
import { parseJavaLabDeepLink } from '@repo/platform';
import { registry } from '@/registry';
import { startPracticeItem, startPracticeSet } from './shell/mode-actions';
import type { WorkspaceStore } from './workspace';

export function applyJavaLabDeepLink(search: string, store: WorkspaceStore): boolean {
  const link = parseJavaLabDeepLink(search);
  if (!link) return false;

  if (link.kind === 'lld') {
    const problem = registry.lldProblems().find((p) => p.id === link.problemId);
    if (!problem) return false;

    if (link.start === 'reference' && problem.referenceSolutions[0]) {
      const refSolution = problem.referenceSolutions[0];
      const refBoardName = `${problem.title} — Reference (${refSolution.name})`;
      const existing = Object.values(store.getState().data.boards).find(
        (b) => b.name === refBoardName,
      );
      if (existing) {
        store.getState().selectBoard(existing.id);
        return true;
      }
      return store.getState().createBoardFromFiles(refBoardName, refSolution.files).ok;
    }

    const existing = Object.values(store.getState().data.boards).find(
      (b) => b.problemId === problem.id,
    );
    if (existing) {
      store.getState().selectBoard(existing.id);
      return true;
    }
    const defaultAnswers = problem.clarifyingQuestions.map((q) => q.defaultAnswer);
    return store.getState().startProblem(problem, defaultAnswers, true, 'guided-lld').ok;
  }

  if (link.kind === 'lesson') {
    return startPracticeItem(store, registry, 'learn', 'lesson', link.lessonId).ok;
  }

  if (link.kind === 'pattern') {
    return startPracticeItem(store, registry, 'learn', 'pattern', link.patternId).ok;
  }

  return startPracticeSet(store, registry, link.topic, 10, Math.random).ok;
}
