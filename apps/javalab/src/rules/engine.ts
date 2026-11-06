/**
 * Rule engine: runs every registry rule on a CodeModel and returns validated, sorted findings.
 * A rule that throws is reported in `errors` and skipped, so one broken rule never hides the rest.
 */
import { FindingSchema, type CodeModel, type Finding, type Rule } from '@/core';
import { registry } from '@/registry';

export interface RuleRun {
  findings: Finding[];
  /** Rules that threw or returned malformed findings: `rule.id: message`. */
  errors: string[];
}

const SEVERITY_ORDER: Record<Finding['severity'], number> = { error: 0, warn: 1, info: 2 };

/** error → warn → info, then file, line, column, rule id. */
export function compareFindings(a: Finding, b: Finding): number {
  return (
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
    (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
    a.range.startLine - b.range.startLine ||
    a.range.startColumn - b.range.startColumn ||
    (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0)
  );
}

export function runRules(model: CodeModel, rules: readonly Rule[] = registry.rules()): RuleRun {
  const findings: Finding[] = [];
  const errors: string[] = [];
  for (const rule of rules) {
    let got: Finding[];
    try {
      got = rule.check(model);
    } catch (e) {
      errors.push(`${rule.id}: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    for (const f of got) {
      const r = FindingSchema.safeParse(f);
      if (!r.success) {
        errors.push(`${rule.id}: malformed finding (${r.error.issues[0]?.message ?? 'invalid'})`);
        continue;
      }
      if (r.data.ruleId !== rule.id) {
        errors.push(`${rule.id}: finding carries ruleId ${r.data.ruleId}`);
        continue;
      }
      findings.push(r.data);
    }
  }
  findings.sort(compareFindings);
  return { findings, errors };
}

/** Findings that fail a rubric's "rules:no-errors" check. */
export const errorFindings = (findings: readonly Finding[]) =>
  findings.filter((f) => f.severity === 'error');

/** `path:line` of each finding, the format of `Rule.fixtures.expect`. */
export const findingLines = (findings: readonly Finding[]) =>
  findings.map((f) => `${f.file}:${f.range.startLine}`);
