/**
 * Step checks and rubric scoring (LLD-WORKFLOW.md). Pure: everything comes in through
 * `ProblemInputs` — the code and its parsed model and review (the app computes those), the saved
 * progress, the board's snapshots and the latest problem test run.
 */
import type {
  CodeModel,
  Finding,
  GuidedStep,
  LldProblem,
  ProblemProgress,
  RelationKind,
  Snapshot,
  SourceFile,
  StepCheck,
} from '@/core';
import { errorFindings, PATTERN_NAMES, type PatternMatch } from '@/rules';
import { changedFiles, sameCode, touchedCount, type FileChanges } from './files';
import { followUpWindow } from './progress';
import { allPass, groupResults, type GroupResult } from './tests';

export interface ProblemInputs {
  problem: LldProblem;
  progress: ProblemProgress;
  /** The board's files now. */
  files: readonly SourceFile[];
  snapshots: readonly Snapshot[];
  model: CodeModel;
  findings: readonly Finding[];
  patterns: readonly PatternMatch[];
}

export interface StepStatus {
  id: GuidedStep['id'];
  done: boolean;
  /** One line: what is there, what is missing. */
  detail: string;
  missing: string[];
}

const simple = (fqn: string) => fqn.replace(/<.*$/s, '').split(/[.$]/).pop() ?? fqn;
const list = (xs: readonly string[]) => xs.join(', ');

/** A relation of `kind` is also satisfied by these (a composition is an association too). */
const SATISFIES: Record<RelationKind, readonly RelationKind[]> = {
  association: ['association', 'aggregation', 'composition'],
  aggregation: ['aggregation', 'composition'],
  composition: ['composition'],
  inheritance: ['inheritance'],
  realization: ['realization'],
  dependency: ['dependency', 'association', 'aggregation', 'composition'],
};

const RELATION_WORD: Record<RelationKind, string> = {
  association: 'associates',
  aggregation: 'aggregates',
  composition: 'composes',
  inheritance: 'extends',
  realization: 'implements',
  dependency: 'uses',
};

/** The latest run's groups (empty totals when nothing ran yet). */
export const runGroups = (x: Pick<ProblemInputs, 'problem' | 'progress'>): GroupResult[] =>
  groupResults(x.problem, x.progress, x.progress.lastRun?.results);

/** True when the code changed after the latest problem test run. */
export function runIsStale(x: Pick<ProblemInputs, 'progress' | 'files'>): boolean {
  const ran = x.progress.lastRun?.files;
  if (!ran) return false;
  const code = (fs: readonly SourceFile[]) => fs.filter((f) => !/Tests?\.java$/.test(f.path));
  const before = new Map(code(ran).map((f) => [f.path, f.content]));
  const now = code(x.files);
  return (
    now.length !== before.size ||
    now.some((f) => {
      const c = before.get(f.path);
      return c === undefined || !sameCode(c, f.content);
    })
  );
}

function testsDetail(groups: GroupResult[], stale: boolean): string {
  const ran = groups.filter((g) => g.total > 0);
  if (ran.length === 0) return 'Not run yet: press Run problem tests.';
  const text = ran.map((g) => `${g.label}: ${g.passed}/${g.total}`).join(' · ');
  return stale ? `${text} (code changed since)` : text;
}

/** Started follow-ups whose tests all pass, with what each changed. */
export function followUpStatus(x: ProblemInputs): {
  id: string;
  title: string;
  started: boolean;
  testsPass: boolean;
  tested: boolean;
  changes?: FileChanges;
}[] {
  const groups = runGroups(x);
  return x.problem.followUps.map((fu) => {
    const started = x.progress.followUps.some((f) => f.id === fu.id);
    const g = groups.find((gr) => gr.id === `followup:${fu.id}`);
    const { before, until } = followUpWindow(x.progress, x.snapshots, fu.id);
    return {
      id: fu.id,
      title: fu.title,
      started,
      testsPass: allPass(g),
      tested: (g?.total ?? 0) > 0,
      ...(before ? { changes: changedFiles(before.files, until?.files ?? x.files) } : {}),
    };
  });
}

export function checkStep(step: GuidedStep, x: ProblemInputs): StepStatus {
  const r = (done: boolean, detail: string, missing: string[] = []): StepStatus => ({
    id: step.id,
    done,
    detail,
    missing,
  });
  const check: StepCheck = step.check;
  const names = new Set(x.model.types.map((t) => t.name));
  switch (check.kind) {
    case 'clarified':
      return x.progress.clarified
        ? r(
            true,
            x.progress.clarified === 'before-coding'
              ? 'Answered before coding.'
              : 'Answered (after the code had changed).',
          )
        : r(false, 'Confirm the answers to the clarifying questions.', ['answers']);
    case 'use-cases': {
      const missing = [
        ...(x.progress.actors.length === 0 ? ['an actor'] : []),
        ...(x.progress.useCases.length < check.min
          ? [`${check.min - x.progress.useCases.length} more use case(s)`]
          : []),
      ];
      return r(
        missing.length === 0,
        `${x.progress.actors.length} actor(s), ${x.progress.useCases.length} use case(s)` +
          (missing.length ? ` — add ${list(missing)}` : ''),
        missing,
      );
    }
    case 'types-exist': {
      const missing = check.types.filter((t) => !names.has(simple(t)));
      return r(
        missing.length === 0,
        missing.length === 0
          ? `All ${check.types.length} classes exist.`
          : `Missing: ${list(missing)}`,
        missing,
      );
    }
    case 'relations-exist': {
      const missing = check.relations
        .filter(
          (want) =>
            !x.model.relations.some(
              (rel) =>
                simple(rel.from) === simple(want.from) &&
                simple(rel.to) === simple(want.to) &&
                SATISFIES[want.kind].includes(rel.kind),
            ),
        )
        .map((m) => `${m.from} ${RELATION_WORD[m.kind]} ${m.to}`);
      return r(
        missing.length === 0,
        missing.length === 0 ? 'All relationships are there.' : `Missing: ${list(missing)}`,
        missing,
      );
    }
    case 'methods-exist': {
      const missing = check.methods
        .filter(
          (m) =>
            !x.model.types.some(
              (t) => t.name === simple(m.type) && t.methods.some((mm) => mm.name === m.name),
            ),
        )
        .map((m) => `${m.type}.${m.name}()`);
      return r(
        missing.length === 0,
        missing.length === 0 ? 'All methods exist.' : `Missing: ${list(missing)}`,
        missing,
      );
    }
    case 'no-findings': {
      const hits = x.findings.filter((f) => check.rules.includes(f.ruleId));
      return r(
        hits.length === 0,
        hits.length === 0
          ? 'No findings.'
          : `${hits.length} finding(s): ${list([...new Set(hits.map((h) => h.ruleId))])}`,
        hits.map((h) => h.ruleId),
      );
    }
    case 'pattern-used': {
      const m = x.patterns.find((p) => p.patternId === check.pattern);
      const name = check.pattern.replace(/^pattern\./, '');
      return m
        ? r(true, `${m.name} detected (${m.confidence} confidence).`)
        : r(false, `No ${name} detected yet.`, [name]);
    }
    case 'tests-pass': {
      const groups = runGroups(x);
      const wanted = groups.filter((g) =>
        check.tests === 'visible'
          ? g.id === 'visible'
          : check.tests === 'hidden'
            ? g.id === 'hidden' || g.id === 'concurrency'
            : g.id === 'visible' || g.id === 'hidden' || g.id === 'concurrency',
      );
      const failing = wanted.filter((g) => !allPass(g)).map((g) => g.label);
      return r(failing.length === 0, testsDetail(wanted, runIsStale(x)), failing);
    }
    case 'follow-ups': {
      const done = followUpStatus(x).filter((f) => f.started && f.testsPass);
      return r(
        done.length >= check.min,
        `${done.length}/${x.problem.followUps.length} follow-up(s) done` +
          (done.length < check.min ? ': start one and make its tests pass' : ''),
        done.length < check.min ? ['follow-up'] : [],
      );
    }
    case 'manual': {
      const ticked = x.progress.ticked.includes(step.id);
      return r(
        ticked,
        ticked ? 'Marked done.' : 'Tick it when you are done.',
        ticked ? [] : [step.id],
      );
    }
  }
}

export const checkSteps = (x: ProblemInputs) => x.problem.steps.map((s) => checkStep(s, x));

// ---------------------------------------------------------------- rubric

export interface RubricItemScore {
  id: string;
  check: string;
  weight: number;
  /** 0..1 */
  fraction: number;
  points: number;
  /** 'pending' = nothing to judge yet (tests not run, follow-up not started). */
  status: 'pass' | 'partial' | 'fail' | 'pending';
  label: string;
  detail: string;
}

export interface RubricScore {
  items: RubricItemScore[];
  /** Points earned, out of 100. */
  total: number;
  /** False until a problem test run exists. */
  tested: boolean;
  stale: boolean;
}

const fractionStatus = (f: number): RubricItemScore['status'] =>
  f >= 1 ? 'pass' : f > 0 ? 'partial' : 'fail';

function testFraction(groups: GroupResult[]): { fraction: number; detail: string; ran: boolean } {
  const total = groups.reduce((n, g) => n + g.total, 0);
  const passed = groups.reduce((n, g) => n + g.passed, 0);
  if (total === 0) return { fraction: 0, detail: 'Not run yet.', ran: false };
  return { fraction: passed / total, detail: `${passed}/${total} pass`, ran: true };
}

function scoreItem(
  item: LldProblem['rubric'][number],
  x: ProblemInputs,
  groups: GroupResult[],
): Omit<RubricItemScore, 'points' | 'id' | 'check' | 'weight'> {
  const c = item.check;
  const byIds = (...ids: string[]) => groups.filter((g) => ids.includes(g.id));
  const tests = (label: string, gs: GroupResult[]) => {
    const t = testFraction(gs);
    return {
      fraction: t.fraction,
      status: t.ran ? fractionStatus(t.fraction) : ('pending' as const),
      label,
      detail: t.detail,
    };
  };
  if (c === 'tests') return tests('All tests pass', byIds('visible', 'hidden', 'concurrency'));
  if (c === 'tests:hidden') return tests('Hidden functional tests pass', byIds('hidden'));
  if (c === 'tests:concurrency') return tests('Concurrency tests pass', byIds('concurrency'));
  if (c === 'clarified') {
    const ok = x.progress.clarified === 'before-coding';
    return {
      fraction: ok ? 1 : 0,
      status: ok ? 'pass' : 'fail',
      label: 'Clarifying questions answered before coding',
      detail: ok
        ? 'Answered before the code changed.'
        : x.progress.clarified
          ? 'Answered only after the code had changed.'
          : 'Not answered.',
    };
  }
  if (c === 'rules:no-errors') {
    const errors = errorFindings(x.findings);
    return {
      fraction: errors.length === 0 ? 1 : 0,
      status: errors.length === 0 ? 'pass' : 'fail',
      label: 'No error-level design findings',
      detail:
        errors.length === 0
          ? `No errors (${x.findings.length} other finding${x.findings.length === 1 ? '' : 's'}).`
          : `${errors.length} error(s): ${list([...new Set(errors.map((e) => e.ruleId))])}`,
    };
  }
  if (c.startsWith('rule.')) {
    const hits = x.findings.filter((f) => f.ruleId === c);
    return {
      fraction: hits.length === 0 ? 1 : 0,
      status: hits.length === 0 ? 'pass' : 'fail',
      label: `No ${c} findings`,
      detail: hits.length === 0 ? 'None.' : `${hits.length} finding(s).`,
    };
  }
  if (c.startsWith('pattern:')) {
    const slug = c.slice('pattern:'.length);
    const m = x.patterns.find((p) => p.patternId === `pattern.${slug}` || p.pattern === slug);
    const name = (PATTERN_NAMES as Record<string, string>)[slug] ?? slug;
    return {
      fraction: m ? 1 : 0,
      status: m ? 'pass' : 'fail',
      label: `${name} used`,
      detail: m
        ? `${m.name} around ${simple(m.roles[0]?.fqn ?? m.key)} (${m.confidence} confidence).`
        : `No ${name} detected.`,
    };
  }
  const fm = /^followup-files:(\d+)(?::(.+))?$/.exec(c);
  if (fm) {
    const max = Number(fm[1]);
    const all = followUpStatus(x);
    const targets = fm[2] ? all.filter((f) => f.id === fm[2]) : all;
    const title = fm[2] ? `"${targets[0]?.title ?? fm[2]}"` : 'Follow-ups';
    const label = `${title} changes at most ${max} existing file${max === 1 ? '' : 's'}`;
    const started = targets.filter((t) => t.started);
    if (started.length === 0) {
      return { fraction: 0, status: 'pending', label, detail: 'Follow-up not started yet.' };
    }
    const parts = targets.map((t) => {
      if (!t.started) return { ok: false, text: `${t.title}: not started` };
      if (!t.tested) return { ok: false, text: `${t.title}: run the tests` };
      if (!t.testsPass) return { ok: false, text: `${t.title}: its tests fail` };
      const n = t.changes ? touchedCount(t.changes) : 0;
      const which =
        t.changes && n > 0 ? ` (${list([...t.changes.changed, ...t.changes.deleted])})` : '';
      return {
        ok: n <= max,
        text: `${t.title}: ${n} existing file${n === 1 ? '' : 's'} changed${which}, ${t.changes?.added.length ?? 0} added`,
      };
    });
    const fraction = parts.filter((p) => p.ok).length / targets.length;
    return {
      fraction,
      status: fractionStatus(fraction),
      label,
      detail: parts.map((p) => p.text).join(' · '),
    };
  }
  return { fraction: 0, status: 'fail', label: c, detail: 'Unknown check.' };
}

export function scoreRubric(x: ProblemInputs): RubricScore {
  const groups = runGroups(x);
  const items = x.problem.rubric.map((item) => {
    const s = scoreItem(item, x, groups);
    return {
      id: item.id,
      check: item.check,
      weight: item.weight,
      ...s,
      points: Math.round(item.weight * s.fraction * 10) / 10,
    };
  });
  const total = Math.round(items.reduce((n, i) => n + i.points, 0) * 10) / 10;
  return { items, total, tested: x.progress.lastRun !== undefined, stale: runIsStale(x) };
}
