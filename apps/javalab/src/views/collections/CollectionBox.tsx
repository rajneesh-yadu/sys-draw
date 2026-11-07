/**
 * One drawn collection: a header (class, heap id, "raw fields" toggle), the change note for this
 * step, and the renderer component its registry entry names.
 */
import { useMemo, type ComponentType } from 'react';
import type { ExecState } from '@/trace';
import { shortClass } from '../format';
import { CollectionEnvContext, type CollectionEnv } from './env';
import { Note } from './parts';
import {
  collectionChange,
  renderCollections,
  previous,
  rendererFor,
  type RenderedCollection,
} from './render';
import { RENDERER_COMPONENTS } from './components';
import type { RendererProps } from './Renderers';

export function CollectionBox({
  rc,
  prev,
  onRaw,
}: {
  rc: RenderedCollection;
  /** The same collection at the previous step (for highlights and resize notes). */
  prev: RenderedCollection | null;
  /** Shows the "raw fields" button. */
  onRaw?: () => void;
}) {
  const change = useMemo(() => collectionChange(rc, prev), [rc, prev]);
  const Component = RENDERER_COMPONENTS[rc.renderer.component] as
    ComponentType<RendererProps> | undefined;
  const cls = rc.object.cls;
  return (
    <div data-collection={rc.renderer.id} className="flex flex-col gap-1">
      <div className="flex items-baseline gap-2 border-b border-inherit px-2 py-0.5">
        <span className="font-semibold">{shortClass(cls)}</span>
        {rc.object.renderHint && rc.object.renderHint !== cls && (
          <span className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
            drawn as {shortClass(rc.object.renderHint)}
          </span>
        )}
        <span className="ml-auto text-[10px] text-slate-500 dark:text-slate-400">{rc.id}</span>
        {onRaw && (
          <button
            type="button"
            onClick={onRaw}
            className="rounded px-1 font-sans text-[10px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Show this object's real fields instead"
          >
            raw fields
          </button>
        )}
      </div>
      <div className="flex flex-col gap-1 px-2 pb-1">
        {change.note && <Note tone="event">{change.note}</Note>}
        {Component ? (
          <Component model={rc.model} change={change} />
        ) : (
          <Note>No component named {rc.renderer.component}.</Note>
        )}
      </div>
    </div>
  );
}

/**
 * Collections tab: every collection on the heap at the current step, drawn by its renderer, with
 * references written as class + id (no arrows).
 */
export function CollectionsView({ exec, prev }: { exec: ExecState; prev?: ExecState | null }) {
  const all = useMemo(() => renderCollections(exec.heap), [exec]);
  const env = useMemo<CollectionEnv>(
    () => ({ heap: exec.heap, arrows: false, stamp: exec.index }),
    [exec],
  );
  const live = [...all.values()].filter((c) => !exec.collectable.has(c.id));
  const summarised = [...exec.heap.values()].some((o) => rendererFor(o) !== null && !all.has(o.id));
  return (
    <CollectionEnvContext.Provider value={env}>
      <div
        data-testid="collections-view"
        className="flex flex-col gap-3 font-mono text-[11px] text-slate-700 dark:text-slate-200"
      >
        {live.length === 0 && (
          <p className="font-sans text-slate-500 dark:text-slate-400">
            No collections at this step.
            {summarised &&
              ' (This trace has collection summaries only: trace it again to see the internals.)'}
          </p>
        )}
        {live.map((rc) => (
          <section
            key={rc.id}
            aria-label={`${shortClass(rc.object.cls)} ${rc.id}`}
            className="rounded border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900"
          >
            <CollectionBox rc={rc} prev={prev ? previous(prev, rc.id) : null} />
          </section>
        ))}
      </div>
    </CollectionEnvContext.Provider>
  );
}
