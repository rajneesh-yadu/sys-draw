/**
 * J21 question bank, without a runner: 150 stand-alone quizzes in the three kinds, each linked
 * to the lesson that explains it (or to its track while that lesson is not written yet), each
 * playable in Predict. Every predict-output quiz with a recorded trace prints exactly its answer
 * in that trace (the traces are real runs: `pnpm javalab:record`); quizzes.runner.test.ts runs
 * the rest on a real runner.
 */
import { describe, expect, it } from 'vitest';
import { LESSON_TRACKS, TraceSchema, type Quiz } from '@/core';
import { parseProject } from '@/model';
import { predictItems, predictTopic, topicOf } from '@/modes';
import { registry } from '@/registry';

const quizzes = registry.quizzes();
const lessons = new Map(registry.lessons().map((l) => [l.id, l]));
/** Predict-output quizzes that are not traced (too many frames or threads to record). */
const UNTRACED_OUTPUT = ['quiz.stack-overflow-catch', 'quiz.virtual-threads-many'];

describe('question bank', () => {
  it('has 150 quizzes of all three kinds', () => {
    expect(quizzes.length).toBeGreaterThanOrEqual(150);
    const kinds = new Set(quizzes.map((q) => q.kind));
    expect(kinds).toEqual(new Set(['predict-output', 'spot-the-bug', 'mcq']));
    for (const k of kinds) {
      expect(quizzes.filter((q) => q.kind === k).length, k).toBeGreaterThanOrEqual(10);
    }
  });

  it('ids do not clash with the lessons’ own predict quizzes', () => {
    const lessonQuizIds = registry.lessons().flatMap((l) => (l.predict ?? []).map((q) => q.id));
    const ids = new Set(quizzes.map((q) => q.id));
    expect(lessonQuizIds.filter((id) => ids.has(id))).toEqual([]);
  });

  it('every written lesson has bank questions linked to it', () => {
    const linked = new Set(quizzes.map((q) => q.lesson).filter(Boolean));
    expect([...lessons.keys()].filter((id) => !linked.has(id))).toEqual([]);
  });

  it('covers every track, and most quizzes link a lesson', () => {
    for (const t of LESSON_TRACKS) {
      expect(
        quizzes.filter((q) => (q.lesson ? lessons.get(q.lesson)?.track : q.topic) === t).length,
        t,
      ).toBeGreaterThanOrEqual(5);
    }
    expect(quizzes.filter((q) => q.lesson).length / quizzes.length).toBeGreaterThan(0.6);
  });

  it('every quiz is a Predict item, with its topic', () => {
    const items = new Map(predictItems(registry).map((p) => [p.quiz.id, p]));
    for (const q of quizzes) {
      const item = items.get(q.id);
      expect(item, q.id).toBeDefined();
      const topic = q.lesson ? lessons.get(q.lesson)!.track : q.topic;
      expect(predictTopic(item!), q.id).toBe(topic);
      expect(topicOf(registry, 'quiz', q.id), q.id).toBe(topic);
    }
  });
});

describe.each(quizzes.map((q) => [q.id, q] as [string, Quiz]))('%s', (_id, q) => {
  it('links an existing lesson, or names its track', () => {
    if (q.lesson) {
      expect(lessons.has(q.lesson), q.lesson).toBe(true);
    } else {
      expect(q.topic).toBeDefined();
      // nothing to show but the quiz's own code
      expect(q.files?.length ?? 0).toBeGreaterThan(0);
    }
    expect(q.options!.length).toBeGreaterThanOrEqual(2);
    expect(q.options).toContain(q.answer);
  });

  it('code parses (spot-the-bug may hold a compile error, not a syntax error)', () => {
    if (!q.files) return;
    expect(q.files.map((f) => f.path)).toEqual([expect.stringMatching(/^[a-z0-9]+\/Main\.java$/)]);
    expect(parseProject(q.files).diagnostics).toEqual([]);
  });

  it('a recorded trace runs this exact code and, for predict-output, prints the answer', async () => {
    if (!q.trace) {
      if (q.kind === 'predict-output') expect(UNTRACED_OUTPUT).toContain(q.id);
      return;
    }
    const t = await registry.loadTrace(q.id);
    expect(TraceSchema.safeParse(t).success).toBe(true);
    expect(t.files).toEqual(q.files);
    if (q.kind === 'predict-output') {
      expect(t.outcome).toBe('ok');
      expect(t.stdout.replace(/\r/g, '').replace(/\n$/, '')).toBe(q.answer);
    }
  });
});
