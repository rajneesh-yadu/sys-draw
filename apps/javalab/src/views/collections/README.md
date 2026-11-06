# views / collections

Collection internals drawn by renderer entries (HashMap buckets, ArrayList capacity, TreeMap red-black tree…).

- **Depends on:** views (format), trace, registry (renderer entries).
- **Public API:** `index.ts` only.
- **Status:** Built in J12. Details: docs/VIEWS.md, "Collection renderers implementation notes (J12)".
- `common.ts` field readers, value slots, `inlineText`, `layoutTree`. `hash.ts`, `lists.ts`,
  `trees.ts` pure models per class. `render.ts` registry lookup (`renderCollection`,
  `renderCollections`, `renderHints`), owned/inline objects, `collectionChange` (diff vs the
  previous step). `Renderers.tsx` the components, `components.ts` name → component,
  `CollectionBox.tsx` header + note + component, and `CollectionsView` (drawer tab).
- **Add a renderer:** a folder in `src/registry/renderers/<id>/entry.ts` (`matches`, `component`),
  a model in `COLLECTION_MODELS`, a component in `RENDERER_COMPONENTS`, a fixture program in
  `fixtures/<name>/files/demo/`, then `node scripts/record-collection-fixtures.mjs <name>` with the
  runner on, and tests in `collections.test.tsx`.
