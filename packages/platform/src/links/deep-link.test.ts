import { describe, expect, it } from 'vitest';
import { parseJavaLabDeepLink, parseLearningReturn, parseSysDrawDeepLink } from './deep-link';

describe('deep-link parsers', () => {
  it('parses safe learning return links and blocks open redirects', () => {
    expect(
      parseLearningReturn('?problem=url-shortener&from=learning:system-design/classic-design-problems'),
    ).toEqual({
      href: 'https://learning.algokram.com/domain/system-design/classic-design-problems',
      label: 'Back to Lesson',
      ref: 'system-design/classic-design-problems',
    });

    expect(
      parseLearningReturn('?from=learning:coding-bank:q-107', 'http://localhost:5174/'),
    ).toEqual({
      href: 'http://localhost:5174/domain/dsa/coding-question-bank?question=q-107',
      label: 'Back to Question Bank',
      ref: 'coding-bank:q-107',
    });

    expect(parseLearningReturn('?from=learning:domain:agentic-ai')).toEqual({
      href: 'https://learning.algokram.com/domain/agentic-ai',
      label: 'Back to Learning App',
      ref: 'domain:agentic-ai',
    });

    expect(parseLearningReturn('?from=https://evil.example')).toBeNull();
    expect(parseLearningReturn('?from=learning:../../etc/passwd')).toBeNull();
    expect(parseLearningReturn('?from=learning:https://evil.example/foo')).toBeNull();
  });

  it('parses SysDraw problem (reference/blank/debug) and lesson deep links', () => {
    expect(parseSysDrawDeepLink('?problem=ai-enterprise-rag&start=reference')).toEqual({
      kind: 'problem',
      problemId: 'problem.ai-enterprise-rag',
      mode: 'sandbox',
      start: 'reference',
    });
    expect(parseSysDrawDeepLink('?problem=problem.url-shortener&mode=guided&start=blank')).toEqual({
      kind: 'problem',
      problemId: 'problem.url-shortener',
      mode: 'guided',
      start: 'blank',
    });
    expect(parseSysDrawDeepLink('?problem=ai-agentic-copilot&start=debug')).toEqual({
      kind: 'problem',
      problemId: 'problem.ai-agentic-copilot',
      mode: 'debug',
      start: 'debug',
    });
    expect(parseSysDrawDeepLink('?lesson=ai-rag-hybrid-search')).toEqual({
      kind: 'lesson',
      lessonId: 'lesson.ai-rag-hybrid-search',
    });
    expect(parseSysDrawDeepLink('')).toBeNull();
  });

  it('parses JavaLab LLD (reference vs practice), lesson, pattern, and quiz deep links', () => {
    expect(parseJavaLabDeepLink('?lld=parking-lot&start=reference')).toEqual({
      kind: 'lld',
      problemId: 'lld.parking-lot',
      start: 'reference',
    });
    expect(parseJavaLabDeepLink('?lld=lld.vending-machine&start=practice')).toEqual({
      kind: 'lld',
      problemId: 'lld.vending-machine',
      start: 'practice',
    });
    expect(parseJavaLabDeepLink('?lesson=collections.hashmap-internals')).toEqual({
      kind: 'lesson',
      lessonId: 'lesson.collections.hashmap-internals',
    });
    expect(parseJavaLabDeepLink('?pattern=strategy')).toEqual({
      kind: 'pattern',
      patternId: 'pattern.strategy',
    });
    expect(parseJavaLabDeepLink('?quiz=collections')).toEqual({
      kind: 'quiz',
      topic: 'collections',
    });
    expect(parseJavaLabDeepLink('?quiz=invalid')).toBeNull();
  });
});
