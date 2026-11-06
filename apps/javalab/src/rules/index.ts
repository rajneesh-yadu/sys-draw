/** rules — public API. Rule engine over the CodeModel, pattern detection, findings. See README.md. */
export { runRules, compareFindings, errorFindings, findingLines, type RuleRun } from './engine';
export {
  detectPatterns,
  confidenceOf,
  DETECTED_PATTERNS,
  PATTERN_NAMES,
  PATTERN_ROLES,
  MIN_SCORE,
  type Confidence,
  type DetectedPattern,
  type PatternMatch,
  type PatternRole,
} from './patterns';
export { reviewModel, EMPTY_REVIEW, type Review } from './review';
