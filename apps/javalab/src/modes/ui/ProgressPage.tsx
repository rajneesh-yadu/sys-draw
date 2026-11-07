/**
 * The Progress page (J20): JavaLab's attempts (scores, attempts, time), the Predict streak, weak
 * topics with something to practise next, and — from the same platform progress store format —
 * SysDraw's progress, so one page shows both apps.
 */
import { useMemo } from 'react';
import { formatDuration, progressSummary, type Attempt } from '@repo/platform';
import { uiClasses } from '@repo/platform/ui';
import type { ModeId } from '@/core';
import type { JavaLabRegistry } from '@/registry';
import { predictStreak } from '../practice';
import { firstSteps, topicStrengths, type Suggestion } from '../topics';

const KIND_LABEL = {
  problem: 'LLD problem',
  lesson: 'Lesson',
  pattern: 'Pattern',
  quiz: 'Predict',
  debug: 'Debug',
} as const;

export function ProgressPage({
  attempts,
  registry,
  modeLabel,
  others = [],
  onPractice,
  onClear,
}: {
  attempts: readonly Attempt[];
  registry: JavaLabRegistry;
  modeLabel(mode: string): string;
  /** Other apps' progress (SysDraw), read-only. */
  others?: readonly { app: string; attempts: readonly Attempt[] }[];
  onPractice(s: Suggestion): void;
  onClear?: (() => void) | undefined;
}) {
  const rows = useMemo(() => progressSummary(attempts), [attempts]);
  const topics = useMemo(() => topicStrengths(registry, attempts), [registry, attempts]);
  const streak = useMemo(() => predictStreak(attempts), [attempts]);
  const weak = topics.filter((t) => t.weak);
  const total = attempts.reduce((s, a) => s + a.durationMs, 0);
  const finished = attempts.filter((a) => a.completed).length;

  return (
    <div data-testid="progress-page" className="flex flex-col gap-4 text-xs">
      <dl className="grid grid-cols-4 gap-2">
        <Tile label="Attempts" value={String(attempts.length)} />
        <Tile label="Finished" value={String(finished)} />
        <Tile label="Time practised" value={formatDuration(total)} />
        <Tile
          label="Predict streak"
          value={`${streak.current} (best ${streak.best})`}
          testId="progress-streak"
        />
      </dl>

      <section aria-label="Weak topics" className="flex flex-col gap-1.5">
        <h3 className={uiClasses.sectionTitle}>Weak topics</h3>
        {attempts.length === 0 ? (
          <>
            <p className="text-slate-500">Nothing practised yet. A good place to start:</p>
            <SuggestionList
              items={firstSteps(registry)}
              modeLabel={modeLabel}
              onPractice={onPractice}
            />
          </>
        ) : weak.length === 0 ? (
          <p className="text-slate-500">No weak topics: every topic you tried scores 70 or more.</p>
        ) : (
          <ul data-testid="weak-topics" className="flex flex-col gap-1.5">
            {weak.map((t) => (
              <li key={t.topic} data-topic={t.topic} className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="w-32 font-medium">{t.label}</span>
                  <span className="h-1.5 flex-1 rounded bg-slate-100 dark:bg-slate-800">
                    <span
                      className="block h-1.5 rounded bg-amber-500"
                      style={{ width: `${Math.max(4, t.strength)}%` }}
                    />
                  </span>
                  <span className="w-10 text-right">{t.strength}%</span>
                </div>
                {t.suggestion && (
                  <button
                    type="button"
                    className="self-start text-indigo-600 hover:underline dark:text-indigo-400"
                    onClick={() => onPractice(t.suggestion!)}
                  >
                    Practise next: {t.suggestion.title} ({modeLabel(t.suggestion.mode)})
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {rows.length > 0 && (
        <section aria-label="JavaLab progress" className="flex flex-col gap-1.5">
          <h3 className={uiClasses.sectionTitle}>By item</h3>
          <SummaryTable rows={rows} modeLabel={modeLabel} />
        </section>
      )}

      {others.map((o) => (
        <section key={o.app} aria-label={`${o.app} progress`} className="flex flex-col gap-1.5">
          <h3 className={uiClasses.sectionTitle}>{o.app}</h3>
          {o.attempts.length === 0 ? (
            <p className="text-slate-500">No {o.app} attempts yet.</p>
          ) : (
            <SummaryTable rows={progressSummary(o.attempts)} modeLabel={(m) => m} />
          )}
        </section>
      ))}

      {onClear && attempts.length > 0 && (
        <button type="button" className={`${uiClasses.button} self-start`} onClick={onClear}>
          Clear JavaLab progress
        </button>
      )}
    </div>
  );
}

function Tile({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="rounded border border-slate-200 p-2 dark:border-slate-800">
      <dt className="text-slate-500">{label}</dt>
      <dd data-testid={testId} className="text-sm font-semibold">
        {value}
      </dd>
    </div>
  );
}

function SuggestionList({
  items,
  modeLabel,
  onPractice,
}: {
  items: readonly Suggestion[];
  modeLabel(mode: ModeId): string;
  onPractice(s: Suggestion): void;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((s) => (
        <li key={`${s.mode}:${s.id}`}>
          <button
            type="button"
            className="text-indigo-600 hover:underline dark:text-indigo-400"
            onClick={() => onPractice(s)}
          >
            {s.title} ({modeLabel(s.mode)})
          </button>
        </li>
      ))}
    </ul>
  );
}

function SummaryTable({
  rows,
  modeLabel,
}: {
  rows: ReturnType<typeof progressSummary>;
  modeLabel(mode: string): string;
}) {
  return (
    <table className="w-full text-left">
      <thead className="text-slate-500">
        <tr>
          <th className="py-1 font-normal">Item</th>
          <th className="font-normal">Kind</th>
          <th className="font-normal">Attempts</th>
          <th className="font-normal">Best</th>
          <th className="font-normal">Time</th>
          <th className="font-normal">Modes</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={`${r.subjectKind}:${r.subjectId}`}
            data-subject={r.subjectId}
            className="border-t border-slate-100 dark:border-slate-800"
          >
            <td className="py-1 pr-2 font-medium">{r.title}</td>
            <td>{KIND_LABEL[r.subjectKind]}</td>
            <td>
              {r.completed}/{r.attempts}
            </td>
            <td>{r.bestScore ?? '—'}</td>
            <td>{formatDuration(r.totalMs)}</td>
            <td className="text-slate-500">{r.byMode.map((m) => modeLabel(m.mode)).join(', ')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
