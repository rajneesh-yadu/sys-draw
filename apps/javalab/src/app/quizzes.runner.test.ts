/**
 * J21 question bank against a real runner (skipped unless JAVALAB_RUNNER_URL is set):
 *   JAVALAB_RUNNER_URL=http://127.0.0.1:7071 pnpm --filter @repo/javalab test quizzes.runner
 * Every quiz with code compiles (a spot-the-bug quiz may be about a compile error: then it must
 * not compile), and every predict-output quiz prints exactly its answer when run fresh, traced
 * or not.
 */
import { describe, expect, it } from 'vitest';
import type { Quiz } from '@/core';
import { registry } from '@/registry';
import { createRunnerClient } from '@/runner-client';

const URL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .JAVALAB_RUNNER_URL;

const withCode = registry.quizzes().filter((q) => q.files);

describe.runIf(URL)('question bank on a real runner', () => {
  const runner = createRunnerClient({ baseUrl: URL! });

  it.each(withCode.map((q) => [q.id, q] as [string, Quiz]))(
    '%s compiles (or is a compile-error spot-the-bug)',
    async (id, q) => {
      const r = await runner.compile({ files: q.files! });
      if (q.kind === 'spot-the-bug' && !r.ok) {
        expect(q.trace, `${id}: a quiz that does not compile has no trace`).toBeUndefined();
        return;
      }
      expect(r.ok, JSON.stringify(r.diagnostics)).toBe(true);
    },
    60_000,
  );

  // A fresh run of every predict-output program (traced or not), as a JUnit test that captures
  // System.out around Main.main: no trace limits, so the virtual-thread and stack quizzes run too.
  it.each(
    withCode.filter((q) => q.kind === 'predict-output').map((q) => [q.id, q] as [string, Quiz]),
  )(
    '%s prints its answer',
    async (_id, q) => {
      const pkg = q.files![0]!.path.split('/')[0]!;
      const r = await runner.test({
        files: q.files!,
        tests: { visible: [outputTest(pkg, q.answer)], hidden: [] },
        limits: { timeoutMs: 60_000 },
      });
      expect(r.outcome, JSON.stringify(r.diagnostics)).toBe('ok');
      expect(r.results.map((t) => [t.status, t.message ?? ''])).toEqual([['pass', '']]);
    },
    120_000,
  );
});

function outputTest(pkg: string, answer: string) {
  return {
    path: `${pkg}/MainOutputTest.java`,
    content: `package ${pkg};

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import org.junit.jupiter.api.Test;

class MainOutputTest {
    @Test
    void printsTheAnswer() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PrintStream old = System.out;
        System.setOut(new PrintStream(out, true));
        try {
            Main.main(new String[0]);
        } finally {
            System.setOut(old);
        }
        String text = out.toString().replace("\\r", "");
        if (text.endsWith("\\n")) text = text.substring(0, text.length() - 1);
        assertEquals(${JSON.stringify(answer)}, text);
    }
}
`,
  };
}
