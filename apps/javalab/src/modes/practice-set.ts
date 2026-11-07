/**
 * Random practice sets (J21): a handful of Predict questions drawn from one topic (a lesson
 * track) or from all of them. Pure functions; the random source is passed in so tests can fix it.
 */
import { LESSON_TRACKS, type LessonTrack, type PracticeSet } from '@/core';
import { LESSON_TRACK_LABELS } from '@/registry';
import { predictTopic, type PredictItem } from './practice';

export type SetTopic = PracticeSet['topic'];

/** Sizes offered by the picker. */
export const SET_SIZES = [5, 10, 20] as const;
export const DEFAULT_SET_SIZE = 10;

export const setTopicLabel = (topic: SetTopic): string =>
  topic === 'all' ? 'All topics' : LESSON_TRACK_LABELS[topic];

/** The items a set on `topic` draws from. */
export const itemsOfTopic = (items: readonly PredictItem[], topic: SetTopic): PredictItem[] =>
  topic === 'all' ? [...items] : items.filter((i) => predictTopic(i) === topic);

/** Topics that have questions, with their counts: 'all' first, then tracks in curriculum order. */
export function setTopics(
  items: readonly PredictItem[],
): { topic: SetTopic; label: string; count: number }[] {
  const out: { topic: SetTopic; label: string; count: number }[] = [
    { topic: 'all', label: setTopicLabel('all'), count: items.length },
  ];
  for (const t of LESSON_TRACKS as readonly LessonTrack[]) {
    const count = itemsOfTopic(items, t).length;
    if (count > 0) out.push({ topic: t, label: setTopicLabel(t), count });
  }
  return out;
}

/**
 * Draw up to `size` distinct questions on `topic` (Fisher–Yates on a copy). `random` returns a
 * number in [0, 1), like Math.random. Undefined when the topic has no questions.
 */
export function drawPracticeSet(
  items: readonly PredictItem[],
  topic: SetTopic,
  size: number,
  random: () => number = Math.random,
): PracticeSet | undefined {
  const pool = itemsOfTopic(items, topic).map((i) => i.quiz.id);
  if (pool.length === 0 || size < 1) return undefined;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return { topic, ids: pool.slice(0, size), results: {} };
}

/** Record a first answer in the set (later answers to the same question change nothing). */
export function recordSetAnswer(set: PracticeSet, quizId: string, right: boolean): PracticeSet {
  if (!set.ids.includes(quizId) || quizId in set.results) return set;
  return { ...set, results: { ...set.results, [quizId]: right } };
}

/** The next question of the set not answered yet, after `currentId` (wrapping); undefined when done. */
export function nextInSet(set: PracticeSet, currentId?: string): string | undefined {
  const at = currentId ? set.ids.indexOf(currentId) : -1;
  for (let k = 1; k <= set.ids.length; k++) {
    const id = set.ids[(at + k + set.ids.length) % set.ids.length]!;
    if (!(id in set.results)) return id;
  }
  return undefined;
}

export interface SetProgress {
  topic: SetTopic;
  label: string;
  size: number;
  /** 1-based position of `currentId` in the set (0 when it is not in it). */
  position: number;
  answered: number;
  right: number;
  done: boolean;
  /** Percent right, once done. */
  score?: number | undefined;
  /** Answered wrong first time, in set order. */
  missed: string[];
}

export function setProgress(set: PracticeSet, currentId?: string): SetProgress {
  const answered = set.ids.filter((id) => id in set.results);
  const right = answered.filter((id) => set.results[id]).length;
  const done = answered.length === set.ids.length;
  return {
    topic: set.topic,
    label: setTopicLabel(set.topic),
    size: set.ids.length,
    position: currentId ? set.ids.indexOf(currentId) + 1 : 0,
    answered: answered.length,
    right,
    done,
    score: done ? Math.round((100 * right) / set.ids.length) : undefined,
    missed: answered.filter((id) => !set.results[id]),
  };
}
