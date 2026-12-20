import { describe, expect, it } from 'vitest';
import { decodeWorkspace } from '@/core';
import { createWorkspaceStore } from './workspace';
import { applyJavaLabDeepLink } from './deep-link';

describe('JavaLab deep-link launcher', () => {
  it('opens a pre-built LLD reference solution with full Java files and reuses it', () => {
    const store = createWorkspaceStore(decodeWorkspace(null));
    expect(applyJavaLabDeepLink('?lld=parking-lot&start=reference', store)).toBe(true);

    const active = store.getState().data.boards[store.getState().activeBoardId]!;
    expect(active.name).toMatch(/Design a parking lot — Reference/);
    expect(active.files.length).toBeGreaterThan(2);

    const countBefore = Object.keys(store.getState().data.boards).length;
    expect(applyJavaLabDeepLink('?lld=parking-lot&start=reference', store)).toBe(true);
    expect(Object.keys(store.getState().data.boards).length).toBe(countBefore);
  });

  it('opens a guided LLD practice board when start=practice', () => {
    const store = createWorkspaceStore(decodeWorkspace(null));
    expect(applyJavaLabDeepLink('?lld=vending-machine&start=practice', store)).toBe(true);

    const active = store.getState().data.boards[store.getState().activeBoardId]!;
    expect(active.problemId).toBe('lld.vending-machine');
    expect(active.mode).toBe('guided-lld');
  });

  it('opens Java trace lessons, design patterns, and predict quizzes', () => {
    const store = createWorkspaceStore(decodeWorkspace(null));
    expect(applyJavaLabDeepLink('?lesson=collections.hashmap-internals', store)).toBe(true);
    expect(store.getState().data.boards[store.getState().activeBoardId]?.practice?.id).toBe(
      'lesson.collections.hashmap-internals',
    );

    expect(applyJavaLabDeepLink('?pattern=strategy', store)).toBe(true);
    expect(store.getState().data.boards[store.getState().activeBoardId]?.practice?.id).toBe(
      'pattern.strategy',
    );

    expect(applyJavaLabDeepLink('?quiz=collections', store)).toBe(true);
    expect(store.getState().data.boards[store.getState().activeBoardId]?.mode).toBe('predict');
  });
});
