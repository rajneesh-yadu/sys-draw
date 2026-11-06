import { defineRule } from '../../kit';

/** Stub (J03): reports nothing yet. J14 implements the check with passing/failing fixtures. */
export const switchOnType = defineRule({
  id: 'rule.switch-on-type',
  title: 'Switch on type',
  severity: 'warn',
  principle: 'OCP',
  check: () => [],
  explain:
    'A switch or if-else chain on a type field (or on instanceof) must be edited every time a new type is added, so the class is not closed for modification.',
  fixHint:
    'Move each branch into its own class behind a shared interface and call it polymorphically.',
  suggestPattern: 'pattern.strategy',
});
