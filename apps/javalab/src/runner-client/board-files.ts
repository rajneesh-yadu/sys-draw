/**
 * Which of a board's files are JUnit tests. A test is a file named `*Test.java` / `*Tests.java`
 * that mentions `org.junit`: the runner compiles those against JUnit 5 (`/test`), while `/compile`
 * and `/trace` get only the other files (they have no JUnit on the classpath).
 */
import type { SourceFile } from '@/core';

export function isTestFile(file: SourceFile): boolean {
  return /Tests?\.java$/.test(file.path) && file.content.includes('org.junit');
}

export function splitTestFiles(files: readonly SourceFile[]): {
  code: SourceFile[];
  tests: SourceFile[];
} {
  const code: SourceFile[] = [];
  const tests: SourceFile[] = [];
  for (const f of files) (isTestFile(f) ? tests : code).push(f);
  return { code, tests };
}
