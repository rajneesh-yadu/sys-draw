import { useSyncExternalStore } from 'react';
import type { PlayerSnapshot, TracePlayer } from '@/trace';

/** Subscribe a component to a player (null-safe). */
export function usePlayer(player: TracePlayer | null): PlayerSnapshot | null {
  return useSyncExternalStore(
    player?.subscribe ?? noopSubscribe,
    player?.getSnapshot ?? nullSnapshot,
  );
}
const noopSubscribe = () => () => {};
const nullSnapshot = () => null;
