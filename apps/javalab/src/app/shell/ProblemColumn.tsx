/**
 * Right column of an LLD problem board (J15): the guided panel from the problems module, fed with
 * the board's code model, design review, progress and latest problem run; plus the dialogs it
 * opens (edit answers, reference comparison).
 */
import { useMemo, useState } from 'react';
import { Dialog } from '@repo/platform/ui';
import type { CodeBoard, LldProblem } from '@/core';
import { InterviewBar, type InterviewState } from '@/modes';
import {
  checkSteps,
  followUpStatus,
  ProblemPanel,
  ProblemStart,
  runGroups,
  scoreRubric,
  type ProblemInputs,
} from '@/problems';
import type { DrawerTab } from '../prefs';
import {
  isBusy,
  runProblemTests,
  useBoardModel,
  useBoardReview,
  useBoardRun,
  useCodeLinks,
  useModeAct,
  useModeSession,
  useRunnerServices,
  useTraceSessionsStore,
  useWorkspaceStore,
} from '../workspace';
import { ReferenceCompare } from './ReferenceCompare';

export function ProblemColumn({
  board,
  problem,
  theme,
  onError,
  onResult,
}: {
  board: CodeBoard & { problem: NonNullable<CodeBoard['problem']> };
  problem: LldProblem;
  theme: 'light' | 'dark';
  onError(message: string): void;
  /** Open a drawer tab (the Tests tab after a run). */
  onResult(tab: DrawerTab): void;
}) {
  const store = useWorkspaceStore();
  const model = useBoardModel();
  const review = useBoardReview();
  const run = useBoardRun(board.id);
  const services = useRunnerServices();
  const sessions = useTraceSessionsStore();
  const setOverlay = useCodeLinks((l) => l.setOverlay);
  const [dialog, setDialog] = useState<'answers' | 'compare' | null>(null);
  const progress = board.problem;
  const session = useModeSession();
  const act = useModeAct();
  const interview =
    board.mode === 'interview' && session?.boardId === board.id && session.modeId === 'interview'
      ? (session.state as InterviewState)
      : undefined;
  // Interview: no hints, references or manual follow-ups until it is finished.
  const guided = board.mode !== 'interview' || progress.interview?.finishedAt !== undefined;

  const inputs: ProblemInputs = useMemo(
    () => ({
      problem,
      progress,
      files: board.files,
      snapshots: board.snapshots,
      model,
      findings: review.findings,
      patterns: review.patterns,
    }),
    [problem, progress, board.files, board.snapshots, model, review],
  );
  const steps = useMemo(() => checkSteps(inputs), [inputs]);
  const score = useMemo(() => scoreRubric(inputs), [inputs]);
  const groups = useMemo(() => runGroups(inputs), [inputs]);
  const followUps = useMemo(() => followUpStatus(inputs), [inputs]);
  const typeNames = useMemo(() => new Set(model.types.map((t) => t.name)), [model]);
  const report = (r: { ok: boolean; reason?: string }) => {
    if (!r.ok && r.reason) onError(r.reason);
  };
  // New classes go into the package of the starter's first file ('parking').
  const pkg = problem.starter[0]?.path.includes('/')
    ? problem.starter[0].path.slice(0, problem.starter[0].path.lastIndexOf('/')).replace(/\//g, '.')
    : '';

  return (
    <aside
      aria-label="Problem"
      data-testid="problem-column"
      className="flex w-80 shrink-0 flex-col overflow-auto border-l border-slate-200 p-3 dark:border-slate-800"
    >
      {board.mode === 'interview' && interview && (
        <InterviewBar
          state={interview}
          act={act}
          followUpTitle={(id) => problem.followUps.find((f) => f.id === id)?.title ?? id}
        />
      )}
      <ProblemPanel
        guided={guided}
        problem={problem}
        progress={progress}
        steps={steps}
        score={score}
        groups={groups}
        followUps={followUps}
        typeNames={typeNames}
        running={isBusy(run)}
        runMessage={run?.message}
        onRunTests={() => {
          void runProblemTests(
            {
              client: services.client,
              monitor: services.monitor,
              runs: services.runs,
              workspace: store,
              sessions,
            },
            board.id,
            problem,
          ).then((r) => {
            if (r.tab) onResult(r.tab);
          });
        }}
        onUpdate={(update) => report(store.getState().updateProblem(board.id, update))}
        onEditAnswers={() => setDialog('answers')}
        onCreateClass={(name) =>
          report(
            store
              .getState()
              .editFromDiagram(board.id, { op: 'add-type', kind: 'class', name, pkg }),
          )
        }
        onShowPatterns={() => {
          const m = review.patterns.find((p) => p.pattern === 'strategy') ?? review.patterns[0];
          if (m) setOverlay(board.id, m.key);
          else onError('No pattern detected in the code yet.');
        }}
        onStartFollowUp={(id) => {
          const fu = problem.followUps.find((f) => f.id === id);
          if (fu) report(store.getState().startFollowUp(board.id, fu));
        }}
        onCompare={() => setDialog('compare')}
      />
      {dialog === 'answers' && (
        <Dialog
          title={`${problem.title}: clarifying questions`}
          onClose={() => setDialog(null)}
          wide
        >
          <ProblemStart
            problem={problem}
            initialAnswers={progress.answers}
            editing
            onStart={(answers) => {
              report(store.getState().confirmAnswers(board.id, problem, answers));
              setDialog(null);
            }}
            onCancel={() => setDialog(null)}
          />
        </Dialog>
      )}
      {dialog === 'compare' && (
        <ReferenceCompare
          problem={problem}
          progress={progress}
          files={board.files}
          theme={theme}
          onClose={() => setDialog(null)}
          onOpenBoard={(name, files) => {
            report(store.getState().createBoardFromFiles(name, files));
            setDialog(null);
          }}
        />
      )}
    </aside>
  );
}

/** The start screen opened from the palette: start a new problem board or continue one. */
export function ProblemStartDialog({
  problem,
  mode = 'guided-lld',
  onClose,
  onError,
}: {
  problem: LldProblem;
  /** Start in Guided LLD (default) or Interview mode (J20). */
  mode?: 'guided-lld' | 'interview';
  onClose(): void;
  onError(message: string): void;
}) {
  const store = useWorkspaceStore();
  const existing = Object.values(store.getState().data.boards)
    .filter(
      (b) =>
        b.problem?.problemId === problem.id && (b.mode === 'interview') === (mode === 'interview'),
    )
    .map((b) => ({ id: b.id, name: b.name }));
  return (
    <Dialog
      title={mode === 'interview' ? `Interview: ${problem.title}` : problem.title}
      onClose={onClose}
      wide
      testId="problem-start-dialog"
    >
      <ProblemStart
        problem={problem}
        existing={existing}
        onStart={(answers, confirmed) => {
          const r = store.getState().startProblem(problem, answers, confirmed, mode);
          if (!r.ok) onError(r.reason);
          onClose();
        }}
        onContinue={(id) => {
          store.getState().selectBoard(id);
          onClose();
        }}
        onCancel={onClose}
      />
    </Dialog>
  );
}
