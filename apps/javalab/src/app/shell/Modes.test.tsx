/**
 * J20 through the real shell: each mode end to end on one item — Learn (lesson from the palette,
 * predict point, trace to the end, quiz), Predict (streak, trace, next question), Debug (failing
 * run, fix, passing run), Refactor (panel and live design checks), Interview (clock, a follow-up
 * arriving on time, finish), Sandbox (switch back), and the Progress page with weak topics.
 * The runner is a fake that passes a test run only when the code is the item's solution; the
 * clock is a fake the test moves. Guided LLD end to end is Problem.test.tsx.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDexieAdapter, createProgressStore, memoryProgressStorage } from '@repo/platform';
import { STORAGE_SCOPE, type SourceFile } from '@/core';
import {
  drawPracticeSet,
  findPredictItem,
  FIRST_FOLLOW_UP_MS,
  predictItems,
  TOPIC_LABELS,
} from '@/modes';
import { sameCode } from '@/problems';
import { registry } from '@/registry';
import type { RunnerClient, RunnerMonitor, RunnerStatus, TestRequest } from '@/runner-client';
import { testMethods } from '../testing/lld';
import { mount } from '../mount';
import { createModeServices } from '../workspace';

const mounted: (() => void)[] = [];
afterEach(() => {
  for (const stop of mounted.splice(0)) stop();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

const online: RunnerStatus = {
  state: 'online',
  health: { name: 'r', version: '0.1.0', jdk: '21', ready: true, javaVersions: [17, 21] },
};
const monitor: RunnerMonitor = {
  getStatus: () => online,
  subscribe: () => () => {},
  start() {},
  stop() {},
  check: async () => online,
  reportOffline() {},
};

/** `/test` passes every test when `pass(req)` holds, else fails them all. */
function judgingClient(
  pass: (req: TestRequest) => boolean,
): RunnerClient & { requests: TestRequest[] } {
  const requests: TestRequest[] = [];
  const results = (files: readonly SourceFile[], hidden: boolean, ok: boolean) =>
    files.flatMap((f) => {
      const cls = f.path.replace(/^.*\//, '').replace(/\.java$/, '');
      return testMethods(f).map((m) => ({
        name: `${cls}.${m}()`,
        status: ok ? ('pass' as const) : ('fail' as const),
        ...(ok ? {} : { message: 'expected <true> but was <false>' }),
        hidden,
        durationMs: 1,
        className: cls,
        methodName: m,
      }));
    });
  return {
    baseUrl: 'fake',
    requests,
    health: vi.fn(),
    compile: vi.fn(),
    trace: vi.fn(),
    bytecode: vi.fn(),
    test: vi.fn(async (req: TestRequest) => {
      requests.push(req);
      const ok = pass(req);
      return {
        outcome: 'ok' as const,
        diagnostics: [],
        results: [...results(req.tests.visible, false, ok), ...results(req.tests.hidden, true, ok)],
        stdout: '',
        stderr: '',
      };
    }),
  };
}

/** The request's code contains every file of `solution` (whitespace aside). */
const hasCode = (solution: readonly SourceFile[]) => (req: TestRequest) =>
  solution.every((s) => req.files.some((f) => f.path === s.path && sameCode(f.content, s.content)));

const T0 = Date.parse('2026-11-07T10:00:00.000Z');

async function start(name: string, client: RunnerClient, options: { random?: () => number } = {}) {
  window.history.replaceState(null, '', '/javalab');
  const clock = { now: T0 };
  const progress = createProgressStore(memoryProgressStorage());
  const modes = createModeServices({
    progress,
    otherApps: () => [{ app: 'SysDraw', attempts: [] }],
    now: () => clock.now,
    ...(options.random ? { random: options.random } : {}),
  });
  const el = document.createElement('div');
  document.body.append(el);
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, {
      adapter: createDexieAdapter(name, { scope: STORAGE_SCOPE }),
      delayMs: 5,
      runner: { client, monitor },
      modes,
    });
  });
  await screen.findByRole('textbox', { name: /^Source of / });
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    act(() => unmount());
    el.remove();
  };
  mounted.push(stop);
  return { stop, clock, progress };
}

const column = () => within(screen.getByTestId('practice-column'));
const chooseMode = (label: string) =>
  fireEvent.change(screen.getByTestId('mode-switcher'), {
    target: {
      value: [...screen.getByTestId('mode-switcher').querySelectorAll('option')].find(
        (o) => o.textContent === label,
      )!.value,
    },
  });
const picker = () => within(screen.getByTestId('mode-picker'));
const source = async (path: string) =>
  (await screen.findByLabelText(`Source of ${path}`)) as HTMLTextAreaElement;

describe('modes in the shell (J20)', () => {
  it('Learn: a lesson from the palette, predict point, trace to the end, quiz passed', async () => {
    const { clock, progress } = await start(
      'modes-learn',
      judgingClient(() => true),
    );
    const lesson = registry.lessons().find((l) => l.id === 'lesson.core.string-pool')!;
    const [q1, q2] = lesson.predict!;
    const palette = within(screen.getByTestId('palette'));
    fireEvent.click(palette.getByRole('tab', { name: 'Lessons' }));
    fireEvent.click(palette.getByRole('button', { name: new RegExp(lesson.title) }));

    expect(await screen.findByTestId('learn-panel')).toBeInTheDocument();
    expect(screen.getByTestId('mode-switcher')).toHaveValue('learn');
    expect(column().getByText(/Before you play the trace/)).toBeInTheDocument();
    // the recorded trace opens by itself
    const timeline = (await screen.findByRole('slider', { name: 'Timeline' })) as HTMLInputElement;
    expect(column().getByTestId('narration')).toHaveTextContent(lesson.narration[0]!.text);

    // predict point: a wrong answer, then the right one
    const quiz = (id: string) =>
      within(
        column()
          .getAllByTestId('quiz')
          .find((q) => q.getAttribute('data-quiz') === id)!,
      );
    const wrong = q1!.options!.find((o) => o !== q1!.answer)!;
    fireEvent.click(quiz(q1!.id).getByRole('button', { name: wrong }));
    expect(quiz(q1!.id).getByText('Not quite — try again.')).toBeInTheDocument();
    fireEvent.click(quiz(q1!.id).getByRole('button', { name: q1!.answer }));
    expect(quiz(q1!.id).getByText(q1!.explanation)).toBeInTheDocument();
    expect(column().getByText(/Play the trace to the end/)).toBeInTheDocument();

    // play to the end: the quiz opens
    fireEvent.change(timeline, { target: { value: timeline.max } });
    await waitFor(() => expect(column().queryByText(/Play the trace to the end/)).toBeNull());
    fireEvent.click(quiz(q2!.id).getByRole('button', { name: q2!.answer }));
    expect(column().getByTestId('mode-success')).toHaveTextContent(
      'Lesson quiz passed · 50% first try.',
    );
    clock.now += 60_000;
    await waitFor(() =>
      expect(progress.getState().attempts).toMatchObject([
        { subjectId: lesson.id, mode: 'learn', completed: true, score: 50 },
      ]),
    );
  }, 30_000);

  it('Predict: answer, streak, trace, next question; a wrong answer makes a weak topic', async () => {
    const { progress } = await start(
      'modes-predict',
      judgingClient(() => true),
    );
    const items = predictItems(registry);
    chooseMode('Predict');
    fireEvent.click(picker().getByRole('button', { name: /Start practising/ }));
    const panel = within(await screen.findByTestId('predict-panel'));
    const first = items[0]!.quiz;
    expect(panel.getByText(first.prompt)).toBeInTheDocument();
    expect(panel.getByTestId('predict-streak')).toHaveTextContent('Streak 0');
    fireEvent.click(panel.getByRole('button', { name: first.answer }));
    expect(panel.getByTestId('predict-result')).toHaveTextContent('Right!');
    expect(panel.getByTestId('predict-streak')).toHaveTextContent('Streak 1');
    expect(await screen.findByRole('slider', { name: 'Timeline' })).toBeInTheDocument();
    await waitFor(() =>
      expect(progress.getState().attempts).toMatchObject([
        { subjectKind: 'quiz', subjectId: first.id, completed: true, score: 100 },
      ]),
    );

    // next question: a different quiz on the same board, streak carried over
    fireEvent.click(panel.getByRole('button', { name: 'Next question' }));
    const second = items[1]!.quiz;
    const p2 = within(await screen.findByTestId('predict-panel'));
    await waitFor(() => expect(p2.getByText(second.prompt)).toBeInTheDocument());
    expect(p2.getByTestId('predict-streak')).toHaveTextContent('Streak 1');
    expect(screen.queryByRole('slider', { name: 'Timeline' })).toBeNull();
    fireEvent.click(
      p2.getByRole('button', { name: second.options!.find((o) => o !== second.answer)! }),
    );
    expect(p2.getByTestId('predict-result')).toHaveTextContent('Not this time');
    expect(p2.getByTestId('predict-streak')).toHaveTextContent('Streak 0');

    // the Progress page: streak, both attempts, a weak topic with a suggestion
    fireEvent.click(screen.getByRole('button', { name: 'Progress' }));
    const page = within(screen.getByTestId('progress-page'));
    await waitFor(() => expect(progress.getState().attempts).toHaveLength(2));
    expect(page.getByTestId('progress-streak')).toHaveTextContent('0 (best 1)');
    expect(page.getByTestId('weak-topics')).toHaveTextContent(
      TOPIC_LABELS[items[1]!.lesson!.track],
    );
    expect(page.getByText('SysDraw')).toBeInTheDocument();
    fireEvent.click(page.getByRole('button', { name: /Practise next:/ }));
    expect(screen.queryByTestId('progress-dialog')).toBeNull();
  }, 30_000);

  it('Predict practice set (J21): a topic, the set walked, the score, a missed lesson', async () => {
    const { progress } = await start(
      'modes-set',
      judgingClient(() => true),
      { random: () => 0 },
    );
    const expected = drawPracticeSet(predictItems(registry), 'collections', 5, () => 0)!;
    chooseMode('Predict');
    const setPicker = within(screen.getByTestId('practice-set-picker'));
    fireEvent.change(setPicker.getByLabelText('Topic'), { target: { value: 'collections' } });
    fireEvent.change(setPicker.getByLabelText('Questions'), { target: { value: '5' } });
    fireEvent.click(setPicker.getByRole('button', { name: 'Start a set of 5' }));
    let missed: string | undefined;
    for (let k = 0; k < 5; k++) {
      const quiz = findPredictItem(registry, expected.ids[k]!)!.quiz;
      const panel = within(await screen.findByTestId('predict-panel'));
      await waitFor(() =>
        expect(panel.getByTestId('predict-set')).toHaveTextContent(`question ${k + 1} of 5`),
      );
      expect(panel.getByText(quiz.prompt)).toBeInTheDocument();
      expect(panel.getByTestId('predict-set')).toHaveTextContent(
        `Practice set · Collections: question ${k + 1} of 5 · ${k <= 1 ? k : k - 1} right`,
      );
      const wrong = k === 1;
      if (wrong) missed = quiz.id;
      fireEvent.click(
        panel.getByRole('button', {
          name: wrong ? quiz.options!.find((o) => o !== quiz.answer)! : quiz.answer,
        }),
      );
      expect(panel.getByTestId('predict-result')).toHaveTextContent(
        wrong ? 'Not this time' : 'Right!',
      );
      // every bank question names the lesson that explains it, when there is one
      if (quiz.lesson) expect(panel.getByTestId('predict-lesson')).toBeInTheDocument();
      if (k < 4) fireEvent.click(panel.getByRole('button', { name: 'Next question' }));
    }
    const summary = within(await screen.findByTestId('predict-set-summary'));
    expect(summary.getByText('Set finished: 4/5 right (80%)')).toBeInTheDocument();
    await waitFor(() => expect(progress.getState().attempts).toHaveLength(5));
    expect(screen.queryByRole('button', { name: 'Next question' })).toBeNull();

    // the missed question's lesson opens in Learn
    const lesson = registry
      .lessons()
      .find((l) => l.id === findPredictItem(registry, missed!)!.lesson!.id)!;
    fireEvent.click(summary.getByRole('button', { name: `Lesson: ${lesson.title}` }));
    await waitFor(() =>
      expect(screen.getByTestId('practice-column')).toHaveAttribute('data-mode', 'learn'),
    );
    expect(within(screen.getByTestId('learn-panel')).getByText(lesson.title)).toBeInTheDocument();
  }, 30_000);

  it('Debug: the symptom, a failing run, the fix, a passing run', async () => {
    const item = registry.debugItems().find((d) => d.id === 'debug.parking-npe')!;
    const client = judgingClient(hasCode(item.solution));
    await start('modes-debug', client);
    chooseMode('Debug');
    fireEvent.click(picker().getByRole('button', { name: new RegExp(item.title) }));
    const panel = within(await screen.findByTestId('debug-panel'));
    expect(panel.getByText(item.symptom)).toBeInTheDocument();
    expect(screen.getByLabelText('parking/ParkingLotTest.java')).toBeInTheDocument();

    await act(async () => fireEvent.click(panel.getByRole('button', { name: 'Run the tests' })));
    expect(client.requests[0]!.tests.visible.map((f) => f.path)).toEqual([
      'parking/ParkingLotTest.java',
    ]);
    // the board's own test file is not what is judged
    expect(client.requests[0]!.files.map((f) => f.path)).not.toContain(
      'parking/ParkingLotTest.java',
    );
    expect(panel.getByTestId('practice-tests')).toHaveAttribute('data-state', 'failing');
    fireEvent.click(panel.getByRole('button', { name: /Hint \(2 left/ }));
    expect(panel.getByText(new RegExp(item.hints[0]!.slice(0, 20)))).toBeInTheDocument();

    // fix it in the editor
    const tree = screen.getByRole('tree', { name: 'Board files' });
    fireEvent.click(within(tree).getByRole('button', { name: 'ParkingLot.java' }));
    const ta = await source('parking/ParkingLot.java');
    fireEvent.change(ta, { target: { value: item.solution[0]!.content } });
    await act(async () => fireEvent.click(panel.getByRole('button', { name: 'Run the tests' })));
    expect(panel.getByTestId('practice-tests')).toHaveAttribute('data-state', 'passing');
    expect(panel.getByTestId('mode-success')).toHaveTextContent('Fixed! Score 80/100.');
    expect(panel.getByText(item.explanation)).toBeInTheDocument();

    // Sandbox works on any board and brings the inspector back
    chooseMode('Sandbox');
    expect(screen.getByTestId('inspector')).toBeInTheDocument();
    expect(screen.getByTestId('mode-switcher')).toHaveValue('sandbox');
    // and back to Debug in place: still fixed
    chooseMode('Debug');
    expect(
      within(screen.getByTestId('debug-panel')).getByTestId('mode-success'),
    ).toBeInTheDocument();
  }, 30_000);

  it('Refactor: the exercise, goal tests sent hidden, live design checks', async () => {
    const pattern = registry.patterns().find((p) => p.id === 'pattern.strategy')!;
    const ex = pattern.refactor!;
    const client = judgingClient(hasCode(ex.solution));
    await start('modes-refactor', client);
    chooseMode('Refactor');
    fireEvent.click(picker().getByRole('button', { name: new RegExp(ex.title) }));
    const panel = within(await screen.findByTestId('refactor-panel'));
    expect(panel.getByText(ex.prompt)).toBeInTheDocument();
    const checks = within(panel.getByTestId('design-checks'));
    await waitFor(() => expect(checks.getAllByRole('listitem')).toHaveLength(ex.checks.length));
    expect(
      checks.getAllByRole('listitem').some((li) => li.getAttribute('data-ok') === 'false'),
    ).toBe(true);
    await act(async () => fireEvent.click(panel.getByRole('button', { name: 'Run the checks' })));
    expect(client.requests[0]!.tests.hidden.map((f) => f.path)).toEqual(ex.goal.map((f) => f.path));
    expect(panel.getByTestId('practice-tests')).toHaveAttribute('data-state', 'failing');
    expect(panel.queryByTestId('mode-success')).toBeNull();

    // write the refactored code: new files for the strategies, Checkout rewritten
    const tree = screen.getByRole('tree', { name: 'Board files' });
    for (const f of ex.solution) {
      const [pkg, file] = f.path.split('/') as [string, string];
      if (!ex.starter.some((s) => s.path === f.path)) {
        fireEvent.click(within(tree).getByRole('button', { name: `New file in ${pkg}` }));
        const input = screen.getByRole('textbox', { name: 'New file name' });
        fireEvent.change(input, { target: { value: file.replace(/\.java$/, '') } });
        fireEvent.keyDown(input, { key: 'Enter' });
      } else {
        fireEvent.click(within(tree).getByRole('button', { name: file }));
      }
      fireEvent.change(await source(f.path), { target: { value: f.content } });
    }
    await waitFor(() =>
      expect(
        checks.getAllByRole('listitem').every((li) => li.getAttribute('data-ok') === 'true'),
      ).toBe(true),
    );
    await act(async () => fireEvent.click(panel.getByRole('button', { name: 'Run the checks' })));
    expect(panel.getByTestId('practice-tests')).toHaveAttribute('data-state', 'passing');
    expect(panel.getByTestId('mode-success')).toHaveTextContent('Refactored! Score 100/100.');
  }, 30_000);

  it('Guided LLD switches to Interview in place on the same problem board', async () => {
    await start(
      'modes-guided',
      judgingClient(() => true),
    );
    const palette = within(screen.getByTestId('palette'));
    fireEvent.click(palette.getByRole('tab', { name: 'LLD' }));
    fireEvent.click(palette.getByRole('button', { name: /Design a parking lot/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm answers and start' }));
    expect(screen.getByTestId('mode-switcher')).toHaveValue('guided-lld');
    expect(screen.getByTestId('problem-panel')).toHaveTextContent('Guided LLD ·');
    const tabs = within(screen.getByRole('tablist', { name: 'Boards' })).getAllByRole('tab');
    chooseMode('Interview');
    expect(screen.queryByTestId('mode-picker')).toBeNull();
    expect(await screen.findByTestId('interview-bar')).toBeInTheDocument();
    expect(screen.getByTestId('problem-panel')).toHaveTextContent('Interview ·');
    expect(
      within(screen.getByRole('tablist', { name: 'Boards' })).getAllByRole('tab'),
    ).toHaveLength(tabs.length);
  }, 30_000);

  it('Interview: clarify, a 45-minute clock, no hints, a follow-up on time, finish', async () => {
    const problem = registry.lldProblems().find((p) => p.id === 'lld.parking-lot')!;
    const { clock, progress } = await start(
      'modes-interview',
      judgingClient(() => true),
    );
    chooseMode('Interview');
    fireEvent.click(picker().getByRole('button', { name: new RegExp(problem.title) }));
    const dialog = within(screen.getByTestId('problem-start-dialog'));
    expect(dialog.getByText(`Interview: ${problem.title}`)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm answers and start' }));

    const bar = within(await screen.findByTestId('interview-bar'));
    expect(screen.getByTestId('mode-switcher')).toHaveValue('interview');
    expect(bar.getByTestId('interview-clock')).toHaveTextContent('45:00');
    const col = within(screen.getByTestId('problem-column'));
    expect(col.queryByRole('button', { name: /^Hint/ })).toBeNull();
    expect(col.queryByRole('button', { name: /Compare with the reference/ })).toBeNull();

    // 20 minutes later the first follow-up arrives by itself
    clock.now += FIRST_FOLLOW_UP_MS + 1000;
    await waitFor(
      () => expect(col.getByTestId('follow-up')).toHaveTextContent(problem.followUps[0]!.title),
      {
        timeout: 3000,
      },
    );
    expect(bar.getByTestId('interview-clock')).toHaveTextContent('24:59');

    fireEvent.click(bar.getByRole('button', { name: 'Finish the interview' }));
    expect(bar.getByTestId('interview-result')).toHaveTextContent('Finished · rubric score');
    expect(col.getByRole('button', { name: /Compare with the reference/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(progress.getState().attempts).toMatchObject([
        { subjectKind: 'problem', subjectId: problem.id, mode: 'interview', completed: true },
      ]),
    );
  }, 30_000);
});
