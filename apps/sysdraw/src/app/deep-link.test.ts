import { describe, expect, it } from 'vitest';
import { createAppStores } from '@/store';
import { applySysDrawDeepLink } from './deep-link';

describe('SysDraw deep-link launcher', () => {
  it('opens a pre-built AI HLD reference solution and reuses it on repeat mount', () => {
    const { workspaceStore, boardStore } = createAppStores();
    expect(
      applySysDrawDeepLink(
        '?problem=ai-enterprise-rag&start=reference',
        workspaceStore,
        boardStore,
      ),
    ).toBe(true);

    const firstId = workspaceStore.getState().activeBoardId;
    const active = workspaceStore.getState().data.boards[firstId]!;
    expect(active.problemId).toBe('problem.ai-enterprise-rag');
    expect(active.graph.nodes.length).toBeGreaterThan(5);

    const countBefore = Object.keys(workspaceStore.getState().data.boards).length;
    expect(
      applySysDrawDeepLink(
        '?problem=ai-enterprise-rag&start=reference',
        workspaceStore,
        boardStore,
      ),
    ).toBe(true);
    expect(Object.keys(workspaceStore.getState().data.boards).length).toBe(countBefore);
  });

  it('opens an empty guided practice board when start=blank', () => {
    const { workspaceStore, boardStore } = createAppStores();
    expect(
      applySysDrawDeepLink(
        '?problem=url-shortener&mode=guided&start=blank',
        workspaceStore,
        boardStore,
      ),
    ).toBe(true);

    const active = workspaceStore.getState().data.boards[workspaceStore.getState().activeBoardId]!;
    expect(active.problemId).toBe('problem.url-shortener');
    expect(active.mode).toBe('guided');
    expect(active.graph.nodes).toHaveLength(0);
  });

  it('opens an interactive AI Learn-mode lesson mini-board', () => {
    const { workspaceStore, boardStore } = createAppStores();
    expect(
      applySysDrawDeepLink('?lesson=ai-rag-hybrid-search', workspaceStore, boardStore),
    ).toBe(true);

    const active = workspaceStore.getState().data.boards[workspaceStore.getState().activeBoardId]!;
    expect(active.mode).toBe('learn');
    expect(active.graph.nodes.length).toBeGreaterThan(3);
  });
});
