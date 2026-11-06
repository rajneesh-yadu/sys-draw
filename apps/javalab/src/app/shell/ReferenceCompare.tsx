/**
 * Reference comparison (J15): your class diagram next to a reference solution's, at the stage
 * that matches your progress (base, or after the follow-ups you started), with the trade-off
 * notes, what each follow-up changed in the reference, and which classes only one side has.
 * Lives in app/ because it combines the problems engine with the model and diagram modules.
 */
import { useMemo, useState } from 'react';
import { Dialog, uiClasses } from '@repo/platform/ui';
import type { CodeModel, DiagramLayout, LldProblem, ProblemProgress, SourceFile } from '@/core';
import { ClassDiagram } from '@/diagram';
import { parseProject } from '@/model';
import { referenceStages } from '@/problems';
import { splitTestFiles } from '@/runner-client';

const noop = () => {};

/**
 * Box positions for one read-only diagram. The diagram places boxes from its `layout` (it lays
 * out new types and reports them through onLayoutChange), so keep them here, not on the board.
 */
function useLocalLayout(): [DiagramLayout, (patch: DiagramLayout) => void] {
  const [layout, setLayout] = useState<DiagramLayout>({});
  return [layout, (patch) => setLayout((l) => ({ ...l, ...patch }))];
}

export function ReferenceCompare({
  problem,
  progress,
  files,
  theme,
  onOpenBoard,
  onClose,
}: {
  problem: LldProblem;
  progress: ProblemProgress;
  /** Your code (test files are left out of the comparison). */
  files: readonly SourceFile[];
  theme: 'light' | 'dark';
  /** Open a reference stage as a new board (to read, run and trace it). */
  onOpenBoard(name: string, files: SourceFile[]): void;
  onClose(): void;
}) {
  const [refIndex, setRefIndex] = useState(0);
  const solution = problem.referenceSolutions[refIndex];
  const stages = useMemo(
    () => (solution ? referenceStages(problem, solution) : []),
    [problem, solution],
  );
  // The stage that matches your progress: after your last started follow-up, if implemented.
  const yourStage = progress.followUps.at(-1)?.id ?? 'base';
  const [stageId, setStageId] = useState<string | null>(null);
  const stage =
    stages.find((s) => s.id === (stageId ?? yourStage)) ?? stages[stages.length - 1] ?? null;
  const refModel = useMemo(() => (stage ? parseProject(stage.files) : null), [stage]);
  const model = useMemo(() => parseProject(splitTestFiles(files).code), [files]);
  const [yourLayout, onYourLayout] = useLocalLayout();
  const [refLayouts, setRefLayouts] = useState<Record<string, DiagramLayout>>({});
  const refKey = `${refIndex}:${stage?.id}`;

  const names = (m: CodeModel) => new Set(m.types.map((t) => t.name));
  const yours = names(model);
  const theirs = refModel ? names(refModel) : new Set<string>();
  const onlyYours = [...yours].filter((n) => !theirs.has(n)).sort();
  const onlyTheirs = [...theirs].filter((n) => !yours.has(n)).sort();
  const stageTitle = (id: string) =>
    id === 'base'
      ? 'Before follow-ups'
      : `After: ${problem.followUps.find((f) => f.id === id)?.title ?? id}`;

  return (
    <Dialog
      title="Your design and the reference solutions"
      onClose={onClose}
      wide
      testId="reference-compare"
    >
      {!solution ? (
        <p className="p-4 text-xs text-slate-500">This problem has no reference solution yet.</p>
      ) : (
        <div className="flex flex-col gap-2 p-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Reference solutions" className="flex gap-1">
              {problem.referenceSolutions.map((s, i) => (
                <button
                  key={s.name}
                  type="button"
                  role="tab"
                  aria-selected={i === refIndex}
                  onClick={() => setRefIndex(i)}
                  className={`rounded px-2 py-0.5 ${i === refIndex ? 'bg-slate-200 font-medium dark:bg-slate-800' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'}`}
                >
                  {s.name}
                </button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-1 text-slate-500">
              Stage
              <select
                aria-label="Stage"
                className={uiClasses.field}
                value={stage?.id ?? 'base'}
                onChange={(e) => setStageId(e.target.value)}
              >
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {stageTitle(s.id)}
                    {s.id === yourStage ? ' (where you are)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid h-[360px] grid-cols-2 gap-2">
            <figure className="flex min-h-0 flex-col rounded border border-slate-200 dark:border-slate-800">
              <figcaption className="border-b border-slate-200 px-2 py-1 font-medium dark:border-slate-800">
                Your design ({model.types.length} types)
              </figcaption>
              <div className="flex min-h-0 flex-1">
                <ClassDiagram
                  key="yours"
                  model={model}
                  layout={yourLayout}
                  theme={theme}
                  onLayoutChange={onYourLayout}
                  onReveal={noop}
                />
              </div>
            </figure>
            <figure
              data-testid="reference-diagram"
              className="flex min-h-0 flex-col rounded border border-slate-200 dark:border-slate-800"
            >
              <figcaption className="border-b border-slate-200 px-2 py-1 font-medium dark:border-slate-800">
                {solution.name} ({refModel?.types.length ?? 0} types)
              </figcaption>
              <div className="flex min-h-0 flex-1">
                {refModel && (
                  <ClassDiagram
                    key={refKey}
                    model={refModel}
                    layout={refLayouts[refKey] ?? {}}
                    theme={theme}
                    onLayoutChange={(patch) =>
                      setRefLayouts((all) => ({ ...all, [refKey]: { ...all[refKey], ...patch } }))
                    }
                    onReveal={noop}
                  />
                )}
              </div>
            </figure>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <h4 className="font-medium">Trade-offs</h4>
              <p data-testid="reference-notes" className="text-slate-600 dark:text-slate-300">
                {solution.notes}
              </p>
              {stage && stage.id !== 'base' && (
                <p className="mt-1 text-slate-600 dark:text-slate-300" data-testid="stage-notes">
                  <span className="font-medium">{stageTitle(stage.id)}:</span> {stage.notes}{' '}
                  <span className="text-slate-500">
                    (changed: {stage.changes.changed.join(', ') || 'none'}; added:{' '}
                    {stage.changes.added.join(', ') || 'none'})
                  </span>
                </p>
              )}
            </div>
            <div>
              <h4 className="font-medium">Classes</h4>
              <p className="text-slate-600 dark:text-slate-300">
                Only in yours: {onlyYours.join(', ') || 'none'}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Only in the reference: {onlyTheirs.join(', ') || 'none'}
              </p>
              {stage && (
                <button
                  type="button"
                  className={`${uiClasses.button} mt-2`}
                  onClick={() =>
                    onOpenBoard(
                      `${problem.title} — ${solution.name} (${stageTitle(stage.id)})`,
                      stage.files,
                    )
                  }
                >
                  Open this reference as a board
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
