import type { TestResult } from '@/core';

export interface TestRow extends TestResult {
  className?: string | undefined;
  methodName?: string | undefined;
}

/** `pkg.LotTest#parksACar` for a result, when the runner said which method it was. */
export const testRef = (r: TestRow): string | null =>
  r.className && r.methodName ? `${r.className}#${r.methodName}` : null;
