/**
 * Bidirectional deep-link URL contract between Algokram Learning and Labs (SysDraw & JavaLab).
 * Pure, React-free, and strictly validated to prevent open-redirect bugs.
 */

export const DEFAULT_LEARNING_APP_URL = 'https://learning.algokram.com';

export type SysDrawDeepLinkMode = 'sandbox' | 'guided' | 'interview' | 'debug' | 'chaos';
export type SysDrawDeepLinkStart = 'reference' | 'blank' | 'debug';

export type SysDrawDeepLink =
  | {
      kind: 'problem';
      problemId: string;
      mode: SysDrawDeepLinkMode;
      start: SysDrawDeepLinkStart;
    }
  | {
      kind: 'lesson';
      lessonId: string;
    };

export type JavaLabQuizTopic =
  | 'all'
  | 'core'
  | 'collections'
  | 'oop'
  | 'concurrency'
  | 'jvm'
  | 'modern';

export type JavaLabDeepLink =
  | {
      kind: 'lld';
      problemId: string;
      start: 'reference' | 'practice';
    }
  | {
      kind: 'lesson';
      lessonId: string;
    }
  | {
      kind: 'pattern';
      patternId: string;
    }
  | {
      kind: 'quiz';
      topic: JavaLabQuizTopic;
    };

export interface LearningReturnLink {
  href: string;
  label: string;
  ref: string;
}

const REGISTRY_ID_RE = /^[a-z0-9][a-z0-9.-]{1,80}$/;
const TOPIC_REF_RE = /^([a-z0-9-]+)\/([a-z0-9-]+)$/;
const CODING_BANK_REF_RE = /^coding-bank:([a-z0-9-]+)$/;
const DOMAIN_REF_RE = /^domain:([a-z0-9-]+)$/;

const SYSDRAW_MODES = new Set<string>(['sandbox', 'guided', 'interview', 'debug', 'chaos']);
const SYSDRAW_STARTS = new Set<string>(['reference', 'blank', 'debug']);
const JAVALAB_QUIZ_TOPICS = new Set<string>([
  'all',
  'core',
  'collections',
  'oop',
  'concurrency',
  'jvm',
  'modern',
]);

function normalizePrefixedId(raw: string | null, prefix: string): string | null {
  const clean = raw?.trim().toLowerCase();
  if (!clean || !REGISTRY_ID_RE.test(clean)) return null;
  return clean.startsWith(`${prefix}.`) ? clean : `${prefix}.${clean}`;
}

/**
 * Parse `?from=learning:<ref>` into a safe return URL anchored to `baseUrl`.
 * Rejects arbitrary URLs or path traversal to prevent open redirects.
 */
export function parseLearningReturn(
  search: string,
  baseUrl: string = DEFAULT_LEARNING_APP_URL,
): LearningReturnLink | null {
  const params = new URLSearchParams(search);
  const from = params.get('from')?.trim();
  if (!from || !from.startsWith('learning:')) return null;

  const ref = from.slice('learning:'.length).trim();
  if (!ref || ref.includes('..') || ref.includes('://')) return null;

  const base = (baseUrl.trim() || DEFAULT_LEARNING_APP_URL).replace(/\/+$/, '');

  const codingMatch = CODING_BANK_REF_RE.exec(ref);
  if (codingMatch?.[1]) {
    return {
      href: `${base}/domain/dsa/coding-question-bank?question=${encodeURIComponent(codingMatch[1])}`,
      label: 'Back to Question Bank',
      ref,
    };
  }

  const domainMatch = DOMAIN_REF_RE.exec(ref);
  if (domainMatch?.[1]) {
    return {
      href: `${base}/domain/${encodeURIComponent(domainMatch[1])}`,
      label: 'Back to Learning App',
      ref,
    };
  }

  const topicMatch = TOPIC_REF_RE.exec(ref);
  if (topicMatch?.[1] && topicMatch[2]) {
    return {
      href: `${base}/domain/${encodeURIComponent(topicMatch[1])}/${encodeURIComponent(topicMatch[2])}`,
      label: 'Back to Lesson',
      ref,
    };
  }

  return null;
}

/** Parse SysDraw deep-link query params (`?problem=...&mode=...&start=...` or `?lesson=...`). */
export function parseSysDrawDeepLink(search: string): SysDrawDeepLink | null {
  const params = new URLSearchParams(search);

  const problemId = normalizePrefixedId(params.get('problem'), 'problem');
  if (problemId) {
    const rawStart = params.get('start')?.trim().toLowerCase();
    const rawMode = params.get('mode')?.trim().toLowerCase();

    let mode: SysDrawDeepLinkMode;
    let start: SysDrawDeepLinkStart;

    if (rawMode && SYSDRAW_MODES.has(rawMode)) {
      mode = rawMode as SysDrawDeepLinkMode;
    } else if (rawStart === 'debug') {
      mode = 'debug';
    } else if (rawStart === 'blank') {
      mode = 'guided';
    } else {
      mode = 'sandbox';
    }

    if (rawStart && SYSDRAW_STARTS.has(rawStart)) {
      start = rawStart as SysDrawDeepLinkStart;
    } else if (mode === 'debug') {
      start = 'debug';
    } else if (mode === 'interview' || mode === 'guided') {
      start = 'blank';
    } else {
      start = 'reference';
    }

    // Enforce legal mode/start pairings
    if (mode === 'debug') start = 'debug';
    else if (mode === 'interview') start = 'blank';
    else if (start === 'debug') mode = 'debug';

    return { kind: 'problem', problemId, mode, start };
  }

  const lessonId = normalizePrefixedId(params.get('lesson'), 'lesson');
  if (lessonId) {
    return { kind: 'lesson', lessonId };
  }

  return null;
}

/** Parse JavaLab deep-link query params (`?lld=...&start=reference|practice`, `?lesson=...`, `?pattern=...`, `?quiz=...`). */
export function parseJavaLabDeepLink(search: string): JavaLabDeepLink | null {
  const params = new URLSearchParams(search);

  const lldId = normalizePrefixedId(params.get('lld'), 'lld');
  if (lldId) {
    const rawStart = params.get('start')?.trim().toLowerCase();
    const start = rawStart === 'practice' || rawStart === 'guided' ? 'practice' : 'reference';
    return { kind: 'lld', problemId: lldId, start };
  }

  const lessonId = normalizePrefixedId(params.get('lesson'), 'lesson');
  if (lessonId) {
    return { kind: 'lesson', lessonId };
  }

  const patternId = normalizePrefixedId(params.get('pattern'), 'pattern');
  if (patternId) {
    return { kind: 'pattern', patternId };
  }

  const rawQuiz = params.get('quiz')?.trim().toLowerCase();
  if (rawQuiz && JAVALAB_QUIZ_TOPICS.has(rawQuiz)) {
    return { kind: 'quiz', topic: rawQuiz as JavaLabQuizTopic };
  }

  return null;
}
