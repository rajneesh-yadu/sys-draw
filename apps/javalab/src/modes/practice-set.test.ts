/** J21 random practice sets: drawing, walking and scoring (pure, with a fixed random source). */
import { describe, expect, it } from 'vitest';
import type { PracticeSet } from '@/core';
import { registry } from '@/registry';
import { predictItems, predictTopic } from './practice';
import {
  drawPracticeSet,
  itemsOfTopic,
  nextInSet,
  recordSetAnswer,
  setProgress,
  setTopics,
} from './practice-set';

const items = predictItems(registry);

/** A seeded LCG in [0, 1). */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

describe('practice sets', () => {
  it('lists every track that has questions, with counts that add up', () => {
    const topics = setTopics(items);
    expect(topics[0]).toMatchObject({ topic: 'all', count: items.length });
    const tracks = topics.slice(1);
    expect(tracks.map((t) => t.topic)).toEqual([
      'core',
      'oop',
      'collections',
      'concurrency',
      'jvm',
      'modern',
    ]);
    expect(tracks.reduce((n, t) => n + t.count, 0)).toBe(items.length);
  });

  it('draws distinct questions on the topic, different sets for different seeds', () => {
    const a = drawPracticeSet(items, 'collections', 10, seeded(1))!;
    const b = drawPracticeSet(items, 'collections', 10, seeded(2))!;
    expect(a.ids).toHaveLength(10);
    expect(new Set(a.ids).size).toBe(10);
    const byId = new Map(items.map((i) => [i.quiz.id, i]));
    for (const id of a.ids) expect(predictTopic(byId.get(id)!)).toBe('collections');
    expect(a.ids).not.toEqual(b.ids);
    expect(drawPracticeSet(items, 'collections', 10, seeded(1))).toEqual(a);
    expect(a.results).toEqual({});
  });

  it('caps the set at the questions available; nothing to draw from gives undefined', () => {
    const jvm = itemsOfTopic(items, 'jvm').length;
    expect(drawPracticeSet(items, 'jvm', 500, seeded(3))!.ids).toHaveLength(jvm);
    expect(drawPracticeSet([], 'all', 5)).toBeUndefined();
    // a random source returning 1 - ε never indexes out of range
    expect(drawPracticeSet(items, 'all', 5, () => 0.9999999)!.ids).toHaveLength(5);
  });

  it('walks unanswered questions, records first answers only, and scores at the end', () => {
    let set: PracticeSet = { topic: 'core', ids: ['q.a', 'q.b', 'q.c'], results: {} };
    expect(nextInSet(set)).toBe('q.a');
    set = recordSetAnswer(set, 'q.a', true);
    set = recordSetAnswer(set, 'q.a', false); // a second try changes nothing
    expect(set.results).toEqual({ 'q.a': true });
    expect(nextInSet(set, 'q.a')).toBe('q.b');
    set = recordSetAnswer(set, 'q.c', false);
    expect(nextInSet(set, 'q.c')).toBe('q.b'); // wraps to the skipped one
    expect(setProgress(set, 'q.c')).toMatchObject({ position: 3, answered: 2, done: false });
    expect(recordSetAnswer(set, 'q.other', true)).toBe(set);
    set = recordSetAnswer(set, 'q.b', true);
    expect(nextInSet(set, 'q.b')).toBeUndefined();
    expect(setProgress(set, 'q.b')).toEqual({
      topic: 'core',
      label: 'Core Java',
      size: 3,
      position: 2,
      answered: 3,
      right: 2,
      done: true,
      score: 67,
      missed: ['q.c'],
    });
  });
});
