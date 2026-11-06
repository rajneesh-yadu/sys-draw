/**
 * Trace sessions: one TracePlayer per board, in memory. The board remembers only a TraceRef
 * (J10 adds the trace store); here a player lives until it is closed or the page reloads.
 */
import { createContext, useContext, useState } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { SourceFile, Trace } from '@/core';
import { TracePlayer } from '@/trace';

export interface TraceSessionsState {
  players: Readonly<Record<string, TracePlayer>>;
  /** Start playing `trace` on a board (replaces any player it had). */
  open(boardId: string, trace: Trace): TracePlayer;
  close(boardId: string): void;
}
export type TraceSessionsStore = StoreApi<TraceSessionsState>;

export function createTraceSessionsStore(): TraceSessionsStore {
  return createStore<TraceSessionsState>()((set, get) => ({
    players: {},
    open(boardId, trace) {
      get().players[boardId]?.dispose();
      const player = new TracePlayer(trace);
      set({ players: { ...get().players, [boardId]: player } });
      return player;
    },
    close(boardId) {
      const { [boardId]: gone, ...rest } = get().players;
      if (!gone) return;
      gone.dispose();
      set({ players: rest });
    },
  }));
}

export const TraceSessionsContext = createContext<TraceSessionsStore | null>(null);

/** The shell's sessions; panes rendered on their own (tests) get a private, empty one. */
export function useTraceSessionsStore(): TraceSessionsStore {
  const shared = useContext(TraceSessionsContext);
  const [own] = useState(() => shared ?? createTraceSessionsStore());
  return shared ?? own;
}

export function useBoardPlayer(boardId: string): TracePlayer | null {
  return useStore(useTraceSessionsStore(), (s) => s.players[boardId] ?? null);
}

/** True when the board's files are not exactly the files the trace ran. */
export function codeChangedSince(trace: Trace, files: readonly SourceFile[]): boolean {
  if (trace.files.length !== files.length) return true;
  const now = new Map(files.map((f) => [f.path, f.content]));
  return trace.files.some((f) => now.get(f.path) !== f.content);
}
