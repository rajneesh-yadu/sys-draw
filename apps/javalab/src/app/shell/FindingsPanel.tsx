/**
 * Findings tab of the bottom drawer (J14): the design review of the active board. Left, rule
 * findings (worst first) that jump to their code, each with why it matters, how to fix it and the
 * suggested pattern; right, detected patterns with confidence and evidence, each of which can be
 * coloured on the class diagram.
 */
import { useMemo } from 'react';
import type { Finding, Pattern, Rule } from '@/core';
import { registry } from '@/registry';
import type { PatternMatch, Review } from '@/rules';

const SEVERITY: Record<Finding['severity'], { label: string; dot: string; text: string }> = {
  error: { label: 'Error', dot: 'bg-red-600', text: 'text-red-700 dark:text-red-400' },
  warn: { label: 'Warning', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-400' },
  info: { label: 'Info', dot: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-400' },
};

const CONFIDENCE: Record<PatternMatch['confidence'], string> = {
  high: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  low: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const PRINCIPLE: Record<NonNullable<Rule['principle']>, string> = {
  SRP: 'Single responsibility',
  OCP: 'Open/Closed',
  LSP: 'Liskov substitution',
  ISP: 'Interface segregation',
  DIP: 'Dependency inversion',
  encapsulation: 'Encapsulation',
  java: 'Java',
  oop: 'OOP',
};

const BUTTON =
  'rounded border border-slate-300 px-1.5 py-0.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

const fileName = (path: string) => path.split('/').pop() ?? path;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function FindingsPanel({
  review,
  typeCount,
  overlayKey,
  onReveal,
  onOverlay,
}: {
  review: Review;
  typeCount: number;
  /** The pattern currently coloured on the diagram. */
  overlayKey: string | null;
  onReveal(f: { file: string; range: Finding['range'] }): void;
  onOverlay(key: string | null): void;
}) {
  const rules = useMemo(() => new Map(registry.rules().map((r) => [r.id, r])), []);
  const { findings, patterns } = review;
  const counts = { error: 0, warn: 0, info: 0 };
  for (const f of findings) counts[f.severity]++;

  if (typeCount === 0) {
    return <p>Design review: SOLID and OOP findings appear here once the board has Java types.</p>;
  }

  return (
    <div data-testid="findings-panel" className="flex gap-4 text-slate-700 dark:text-slate-200">
      <section aria-label="Findings" className="min-w-0 flex-[3]">
        <p className="mb-1 text-slate-500" data-testid="findings-summary">
          {findings.length === 0
            ? `No findings: ${rules.size} review rules checked ${plural(typeCount, 'type')}.`
            : [
                plural(findings.length, 'finding'),
                counts.error ? plural(counts.error, 'error') : '',
                counts.warn ? plural(counts.warn, 'warning') : '',
                counts.info ? `${counts.info} info` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
        </p>
        <ul className="flex flex-col gap-1.5">
          {findings.map((f, i) => (
            <FindingRow
              key={`${f.ruleId}:${f.file}:${f.range.startLine}:${i}`}
              finding={f}
              rule={rules.get(f.ruleId)}
              onReveal={onReveal}
            />
          ))}
        </ul>
      </section>
      <section
        aria-label="Patterns"
        className="min-w-0 flex-[2] border-l border-slate-200 pl-3 dark:border-slate-800"
      >
        <p className="mb-1 text-slate-500">
          Patterns detected{' '}
          <span className="text-[10px]">(structural heuristic, with confidence)</span>
        </p>
        {patterns.length === 0 ? (
          <p className="text-slate-500">None recognised.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {patterns.map((p) => (
              <li
                key={p.key}
                data-testid={`pattern-${p.key}`}
                className="rounded border border-slate-200 p-1.5 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="font-medium hover:underline"
                    onClick={() => onReveal(p)}
                    title="Show the code"
                  >
                    {p.name}
                  </button>
                  <span className="truncate text-slate-500">
                    {p.roles
                      .slice(0, 3)
                      .map((r) => `${r.fqn.split(/[.$]/).pop()} (${r.role})`)
                      .join(', ')}
                    {p.roles.length > 3 ? '…' : ''}
                  </span>
                  <span
                    className={`ml-auto shrink-0 rounded px-1 text-[10px] ${CONFIDENCE[p.confidence]}`}
                  >
                    {p.confidence}
                  </span>
                  <button
                    type="button"
                    className={`${BUTTON} shrink-0`}
                    aria-pressed={overlayKey === p.key}
                    onClick={() => onOverlay(overlayKey === p.key ? null : p.key)}
                  >
                    {overlayKey === p.key ? 'Hide on diagram' : 'Show on diagram'}
                  </button>
                </div>
                <ul className="mt-0.5 list-disc pl-4 text-slate-500">
                  {p.evidence.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FindingRow({
  finding: f,
  rule,
  onReveal,
}: {
  finding: Finding;
  rule: Rule | undefined;
  onReveal(f: { file: string; range: Finding['range'] }): void;
}) {
  const sev = SEVERITY[f.severity];
  const pattern =
    f.suggestPattern && registry.has(f.suggestPattern)
      ? (registry.require(f.suggestPattern, 'pattern') as Pattern)
      : undefined;
  return (
    <li
      data-testid="finding"
      data-rule={f.ruleId}
      data-severity={f.severity}
      className="rounded border border-slate-200 p-1.5 dark:border-slate-800"
    >
      <div className="flex items-start gap-1.5">
        <span aria-hidden className={`mt-1 h-2 w-2 shrink-0 rounded-full ${sev.dot}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5">
            <span className={`font-medium ${sev.text}`}>
              <span className="sr-only">{sev.label}: </span>
              {rule?.title ?? f.ruleId}
            </span>
            {rule?.principle && (
              <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {PRINCIPLE[rule.principle]}
              </span>
            )}
            <button
              type="button"
              className="ml-auto font-mono text-[11px] text-indigo-700 hover:underline dark:text-indigo-300"
              onClick={() => onReveal(f)}
              title={`Go to ${f.file}:${f.range.startLine}`}
            >
              {fileName(f.file)}:{f.range.startLine}
            </button>
          </div>
          <p className="mt-0.5">{f.message}</p>
          {rule && (
            <details className="mt-0.5 text-slate-500">
              <summary className="cursor-pointer select-none">
                Why it matters and how to fix it
              </summary>
              <p className="mt-0.5">{rule.explain}</p>
              <p className="mt-0.5">
                <span className="font-medium">Fix: </span>
                {rule.fixHint}
              </p>
              {pattern && (
                <p className="mt-0.5" data-testid="suggested-pattern">
                  <span className="font-medium">Suggested refactor: {pattern.name}. </span>
                  {pattern.intent}
                </p>
              )}
            </details>
          )}
        </div>
      </div>
    </li>
  );
}
