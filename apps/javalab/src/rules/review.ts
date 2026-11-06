/** One call for the app: rule findings + pattern matches for a CodeModel. */
import type { CodeModel, Finding, Rule } from '@/core';
import { runRules } from './engine';
import { detectPatterns, type PatternMatch } from './patterns';

export interface Review {
  findings: Finding[];
  patterns: PatternMatch[];
  errors: string[];
}

export const EMPTY_REVIEW: Review = { findings: [], patterns: [], errors: [] };

export function reviewModel(model: CodeModel, rules?: readonly Rule[]): Review {
  if (model.types.length === 0) return EMPTY_REVIEW;
  const { findings, errors } = runRules(model, rules);
  return { findings, patterns: detectPatterns(model), errors };
}
