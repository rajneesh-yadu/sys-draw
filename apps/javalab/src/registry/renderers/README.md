# registry / renderers

Renderers that draw specific classes specially (HashMap as buckets, ArrayList as a backing array).

- **Depends on:** registry.
- **Public API:** `index.ts` only.
- **Status:** 8 entries (J12): hashmap, hashset, arraylist, linkedlist, treemap (+ TreeSet),
  priorityqueue, arraydeque, concurrenthashmap. `component` must be a name in
  `views/collections` (`RENDERER_COMPONENTS`); `matches` are also sent to the runner as render hints.
- **Built in:** J12.
- **Registry ids:** `renderer.<id>`.
