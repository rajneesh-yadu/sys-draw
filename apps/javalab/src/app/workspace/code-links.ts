/**
 * Code ⇄ diagram links: where the code cursor is (the diagram highlights it) and the last
 * "show this code" request (a diagram click; the editor selects it). A small store of its own,
 * so moving the caret re-renders only the panes that listen.
 */
import { createContext, useContext, useState } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Range } from '@/core';

export interface CodeCursor {
  boardId: string;
  file: string;
  line: number;
}
export interface CodeReveal {
  boardId: string;
  file: string;
  range: Range;
  /** Changes on every request, so clicking the same box twice selects it again. */
  nonce: number;
}

/** Which detected pattern the class diagram colours (J14); `key` is a PatternMatch key. */
export interface PatternOverlayChoice {
  boardId: string;
  key: string;
}

export interface CodeLinksState {
  cursor: CodeCursor | null;
  reveal: CodeReveal | null;
  overlay: PatternOverlayChoice | null;
  setCursor(boardId: string, file: string, line: number): void;
  revealCode(boardId: string, file: string, range: Range): void;
  /** Show a pattern's roles on the diagram (null = off). */
  setOverlay(boardId: string, key: string | null): void;
}
export type CodeLinksStore = StoreApi<CodeLinksState>;

export function createCodeLinksStore(): CodeLinksStore {
  return createStore<CodeLinksState>()((set, get) => ({
    cursor: null,
    reveal: null,
    overlay: null,
    setCursor(boardId, file, line) {
      const c = get().cursor;
      if (c?.boardId !== boardId || c.file !== file || c.line !== line) {
        set({ cursor: { boardId, file, line } });
      }
    },
    revealCode(boardId, file, range) {
      set({ reveal: { boardId, file, range, nonce: (get().reveal?.nonce ?? 0) + 1 } });
    },
    setOverlay(boardId, key) {
      set({ overlay: key === null ? null : { boardId, key } });
    },
  }));
}

export const CodeLinksContext = createContext<CodeLinksStore | null>(null);

/** The shell's links store; panes rendered on their own (tests) get a private one. */
export function useCodeLinksStore(): CodeLinksStore {
  const shared = useContext(CodeLinksContext);
  const [own] = useState(() => shared ?? createCodeLinksStore());
  return shared ?? own;
}

export function useCodeLinks<T>(select: (s: CodeLinksState) => T): T {
  return useStore(useCodeLinksStore(), select);
}
