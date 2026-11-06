/** Problem progress: a fresh record for a new problem board, and small queries over it. */
import type { FollowUp, LldProblem, ProblemProgress, Snapshot, SourceFile } from '@/core';
import { isTestFile } from '@/runner-client';
import { sameCode } from './files';

export function newProgress(
  problem: LldProblem,
  startedAt: string,
  answers: readonly string[] = problem.clarifyingQuestions.map((q) => q.defaultAnswer),
): ProblemProgress {
  return {
    problemId: problem.id,
    startedAt,
    answers: problem.clarifyingQuestions.map((q, i) => answers[i] ?? q.defaultAnswer),
    actors: [],
    useCases: [],
    currentStep: problem.steps[0]?.id ?? 'clarify',
    ticked: [],
    hints: {},
    followUps: [],
  };
}

/** The files a new problem board starts with: the starter and the visible tests. */
export function problemBoardFiles(problem: LldProblem): SourceFile[] {
  return [...problem.starter, ...problem.tests.visible].map((f) => ({ ...f }));
}

/** True while the code (tests left aside) is still exactly the starter. */
export function isStarterCode(problem: LldProblem, files: readonly SourceFile[]): boolean {
  const starter = new Map(problem.starter.map((f) => [f.path, f.content]));
  const code = files.filter((f) => !isTestFile(f));
  return (
    code.length === starter.size &&
    code.every((f) => {
      const s = starter.get(f.path);
      return s !== undefined && sameCode(s, f.content);
    })
  );
}

/** Answers that differ from the defaults (the tests check the defaults). */
export function changedAnswers(problem: LldProblem, answers: readonly string[]): number[] {
  return problem.clarifyingQuestions
    .map((q, i) =>
      answers[i] !== undefined && answers[i]!.trim() !== q.defaultAnswer.trim() ? i : -1,
    )
    .filter((i) => i >= 0);
}

/** The next follow-up to start, if any. */
export function nextFollowUp(problem: LldProblem, progress: ProblemProgress): FollowUp | undefined {
  const started = new Set(progress.followUps.map((f) => f.id));
  return problem.followUps.find((f) => !started.has(f.id));
}

/** The code just before follow-up `id` started, and just before the next one did (if it has). */
export function followUpWindow(
  progress: ProblemProgress,
  snapshots: readonly Snapshot[],
  id: string,
): { before?: Snapshot; until?: Snapshot } {
  const i = progress.followUps.findIndex((f) => f.id === id);
  if (i < 0) return {};
  const find = (snapshotId: string | undefined) => snapshots.find((s) => s.id === snapshotId);
  const before = find(progress.followUps[i]!.snapshotId);
  const until = find(progress.followUps[i + 1]?.snapshotId);
  return { ...(before ? { before } : {}), ...(until ? { until } : {}) };
}
