/**
 * Problem test runs: one `/test` request with every test that applies (visible, hidden,
 * concurrency, and the tests of the follow-ups started so far), and the results grouped back.
 * The problem's own copies of the tests are sent, never the board's (the user may have edited
 * the visible tests on the board).
 */
import type { JavaVersion, LldProblem, ProblemProgress, SourceFile, TestResult } from '@/core';
import { splitTestFiles, type TestRequest } from '@/runner-client';
import { testClassOf } from './files';

export type TestGroupId = 'visible' | 'hidden' | 'concurrency' | `followup:${string}`;

export interface TestGroupSpec {
  id: TestGroupId;
  label: string;
  files: SourceFile[];
  hidden: boolean;
}

/** Groups that apply now: follow-ups only once started. */
export function testGroups(
  problem: LldProblem,
  progress: Pick<ProblemProgress, 'followUps'> | undefined,
): TestGroupSpec[] {
  const groups: TestGroupSpec[] = [
    { id: 'visible', label: 'Visible tests', files: problem.tests.visible, hidden: false },
    { id: 'hidden', label: 'Hidden tests', files: problem.tests.hidden, hidden: true },
  ];
  if (problem.tests.concurrency?.length) {
    groups.push({
      id: 'concurrency',
      label: 'Concurrency tests',
      files: problem.tests.concurrency,
      hidden: true,
    });
  }
  const started = new Set(progress?.followUps.map((f) => f.id) ?? []);
  for (const fu of problem.followUps) {
    if (started.has(fu.id)) {
      groups.push({
        id: `followup:${fu.id}`,
        label: `Follow-up: ${fu.title}`,
        files: fu.tests,
        hidden: false,
      });
    }
  }
  return groups.filter((g) => g.files.length > 0);
}

/** The board's code (its own test files left out) with every test that applies. */
export function problemTestRequest(
  problem: LldProblem,
  progress: Pick<ProblemProgress, 'followUps'> | undefined,
  files: readonly SourceFile[],
  javaVersion: JavaVersion,
  /** Groups to leave out (follow-up tests that don't compile yet). */
  skip: readonly TestGroupId[] = [],
): TestRequest {
  const groups = testGroups(problem, progress).filter((g) => !skip.includes(g.id));
  return {
    files: splitTestFiles(files).code,
    javaVersion,
    tests: {
      visible: groups.filter((g) => !g.hidden).flatMap((g) => g.files),
      hidden: groups.filter((g) => g.hidden).flatMap((g) => g.files),
    },
    // 40 rounds of 8 threads, plus everything else, in one JVM
    limits: { timeoutMs: 30_000 },
  };
}

export interface GroupResult {
  id: TestGroupId;
  label: string;
  hidden: boolean;
  passed: number;
  total: number;
  results: TestResult[];
}

/** 'LotTest.parks()' → 'LotTest'. */
const classOfResult = (name: string) => name.replace(/\..*$/, '');

/**
 * Results per group that applies (a group with no results yet has total 0). Results are
 * matched to groups by their test class.
 */
export function groupResults(
  problem: LldProblem,
  progress: Pick<ProblemProgress, 'followUps'> | undefined,
  results: readonly TestResult[] | undefined,
): GroupResult[] {
  return testGroups(problem, progress).map((g) => {
    const classes = new Set(g.files.map(testClassOf));
    const mine = (results ?? []).filter((r) => classes.has(classOfResult(r.name)));
    return {
      id: g.id,
      label: g.label,
      hidden: g.hidden,
      passed: mine.filter((r) => r.status === 'pass').length,
      total: mine.length,
      results: mine,
    };
  });
}

export const allPass = (g: GroupResult | undefined) =>
  g !== undefined && g.total > 0 && g.passed === g.total;

/** The group a test file path belongs to. */
export function groupOfFile(
  problem: LldProblem,
  progress: Pick<ProblemProgress, 'followUps'> | undefined,
  path: string,
): TestGroupId | undefined {
  return testGroups(problem, progress).find((g) => g.files.some((f) => f.path === path))?.id;
}

/**
 * Follow-up groups whose test files are the only ones with compile errors: the run can go on
 * without them (their tests need classes the user hasn't written yet). Empty when anything
 * else fails to compile.
 */
export function uncompiledFollowUps(
  problem: LldProblem,
  progress: Pick<ProblemProgress, 'followUps'> | undefined,
  errorFiles: readonly string[],
): TestGroupId[] {
  if (errorFiles.length === 0) return [];
  const groups = errorFiles.map((f) => groupOfFile(problem, progress, f));
  if (groups.some((g) => g === undefined || !g.startsWith('followup:'))) return [];
  return [...new Set(groups as TestGroupId[])];
}

/** One error result per test class of a group that did not compile. */
export function notCompiledResults(
  problem: LldProblem,
  progress: Pick<ProblemProgress, 'followUps'> | undefined,
  group: TestGroupId,
  message: string,
): TestResult[] {
  const spec = testGroups(problem, progress).find((g) => g.id === group);
  return (spec?.files ?? []).map((f) => ({
    name: `${testClassOf(f)}.(does not compile)`,
    status: 'error' as const,
    message,
    hidden: spec!.hidden,
    durationMs: 0,
  }));
}
