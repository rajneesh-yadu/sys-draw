/**
 * Topics and weak-topic suggestions for the Progress page (J20). Every subject of an attempt
 * belongs to one topic (a lesson track, patterns or LLD); a topic is weak when its subjects
 * score low or stay unfinished, and each weak topic gets one thing to practise next.
 */
import type { Attempt, SubjectKind } from '@repo/platform';
import { LESSON_TRACKS, TOPIC_IDS, type ModeId, type TopicId } from '@/core';
import { LESSON_TRACK_LABELS, type JavaLabRegistry } from '@/registry';
import { predictItems, predictTopic } from './practice';

export const TOPIC_LABELS: Record<TopicId, string> = {
  ...LESSON_TRACK_LABELS,
  patterns: 'Design patterns',
  lld: 'LLD problems',
};

/** The topic of a subject, or undefined when the registry no longer has it. */
export function topicOf(
  registry: JavaLabRegistry,
  kind: SubjectKind,
  id: string,
): TopicId | undefined {
  switch (kind) {
    case 'lesson':
      return registry.lessons().find((l) => l.id === id)?.track;
    case 'quiz': {
      const lesson = registry.lessons().find((l) => l.predict?.some((q) => q.id === id));
      if (lesson) return lesson.track;
      const quiz = registry.quizzes().find((q) => q.id === id);
      if (!quiz) return undefined;
      const linked = quiz.lesson && registry.lessons().find((l) => l.id === quiz.lesson);
      return linked ? linked.track : (quiz.topic ?? 'core');
    }
    case 'pattern':
      return registry.patterns().some((p) => p.id === id) ? 'patterns' : undefined;
    case 'debug':
      return registry.debugItems().find((d) => d.id === id)?.topic;
    case 'problem':
      return registry.lldProblems().some((p) => p.id === id) ? 'lld' : undefined;
  }
}

/** Something to practise: which mode, on what. */
export interface Suggestion {
  mode: ModeId;
  kind: SubjectKind;
  id: string;
  title: string;
}

export interface TopicStrength {
  topic: TopicId;
  label: string;
  /** Subjects tried in this topic. */
  subjects: number;
  attempts: number;
  /** 0–100: mean over subjects of the best score (finished without a score = 100, unfinished = 0). */
  strength: number;
  weak: boolean;
  suggestion?: Suggestion | undefined;
}

/** Below this strength a topic is weak. */
export const WEAK_BELOW = 70;

/** Everything one could practise in a topic, easiest first. */
export function topicItems(registry: JavaLabRegistry, topic: TopicId): Suggestion[] {
  const out: Suggestion[] = [];
  if ((LESSON_TRACKS as readonly string[]).includes(topic)) {
    for (const l of [...registry.lessons()]
      .filter((l) => l.track === topic)
      .sort((a, b) => a.level - b.level || a.title.localeCompare(b.title))) {
      out.push({ mode: 'learn', kind: 'lesson', id: l.id, title: l.title });
    }
    for (const p of predictItems(registry).filter((p) => predictTopic(p) === topic)) {
      out.push({ mode: 'predict', kind: 'quiz', id: p.quiz.id, title: p.quiz.prompt });
    }
  }
  for (const d of [...registry.debugItems()]
    .filter((d) => d.topic === topic)
    .sort((a, b) => a.level - b.level || a.title.localeCompare(b.title))) {
    out.push({ mode: 'debug', kind: 'debug', id: d.id, title: d.title });
  }
  if (topic === 'patterns') {
    for (const p of registry.patterns().filter((p) => p.refactor)) {
      out.push({ mode: 'refactor', kind: 'pattern', id: p.id, title: p.refactor!.title });
    }
  }
  if (topic === 'lld') {
    for (const p of [...registry.lldProblems()].sort((a, b) => a.level - b.level)) {
      out.push({ mode: 'guided-lld', kind: 'problem', id: p.id, title: p.title });
    }
  }
  return out;
}

const subjectKey = (a: Pick<Attempt, 'subjectKind' | 'subjectId'>) =>
  `${a.subjectKind}:${a.subjectId}`;

/**
 * Strength per topic that has attempts, weakest first, each with a suggestion: the first item of
 * the topic not yet finished well (best score below WEAK_BELOW, or never tried), else the weakest
 * subject tried.
 */
export function topicStrengths(
  registry: JavaLabRegistry,
  attempts: readonly Attempt[],
): TopicStrength[] {
  const bySubject = new Map<string, Attempt[]>();
  for (const a of attempts) {
    bySubject.set(subjectKey(a), [...(bySubject.get(subjectKey(a)) ?? []), a]);
  }
  const subjectScore = (list: Attempt[]) =>
    Math.max(...list.map((a) => (a.completed ? (a.score ?? 100) : (a.score ?? 0))));
  const byTopic = new Map<TopicId, { score: number; attempts: number; key: string }[]>();
  for (const [key, list] of bySubject) {
    const topic = topicOf(registry, list[0]!.subjectKind, list[0]!.subjectId);
    if (!topic) continue;
    byTopic.set(topic, [
      ...(byTopic.get(topic) ?? []),
      { score: subjectScore(list), attempts: list.length, key },
    ]);
  }
  const rows: TopicStrength[] = [];
  for (const topic of TOPIC_IDS) {
    const subjects = byTopic.get(topic);
    if (!subjects) continue;
    const strength = Math.round(subjects.reduce((s, x) => s + x.score, 0) / subjects.length);
    const scoreOf = new Map(subjects.map((s) => [s.key, s.score]));
    const items = topicItems(registry, topic);
    const keyOf = (s: Suggestion) => `${s.kind}:${s.id}`;
    const suggestion =
      items.find((s) => (scoreOf.get(keyOf(s)) ?? -1) < WEAK_BELOW) ??
      [...items].sort((a, b) => (scoreOf.get(keyOf(a)) ?? 0) - (scoreOf.get(keyOf(b)) ?? 0))[0];
    rows.push({
      topic,
      label: TOPIC_LABELS[topic],
      subjects: subjects.length,
      attempts: subjects.reduce((s, x) => s + x.attempts, 0),
      strength,
      weak: strength < WEAK_BELOW,
      suggestion,
    });
  }
  return rows.sort((a, b) => a.strength - b.strength || a.label.localeCompare(b.label));
}

/** Where to start when nothing has been tried yet: the first lesson, debug item and problem. */
export function firstSteps(registry: JavaLabRegistry): Suggestion[] {
  return [
    topicItems(registry, 'core')[0],
    topicItems(registry, 'core').find((s) => s.mode === 'debug'),
    topicItems(registry, 'lld')[0],
  ].filter((s): s is Suggestion => s !== undefined);
}
