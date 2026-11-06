/** What collection renderers read from their surroundings (heap, arrows on/off, hover, step). */
import { createContext, useContext } from 'react';
import type { Heap } from './common';

export interface CollectionEnv {
  heap: Heap;
  /** Inside the memory view: references get an anchor dot the view draws an arrow from. */
  arrows: boolean;
  onHover?: (key: string | null) => void;
  /** Step index, so changed values replay their highlight on every step. */
  stamp: number;
}

export const CollectionEnvContext = createContext<CollectionEnv>({
  heap: new Map(),
  arrows: false,
  stamp: 0,
});

export const useEnv = () => useContext(CollectionEnvContext);

/** Class names for a value / node that changed at this step. */
export const CHANGED =
  'ring-2 ring-amber-400 bg-amber-50 dark:bg-amber-950/40 motion-safe:animate-[jl-flash_1.2s_ease-out]';
