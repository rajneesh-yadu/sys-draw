/** Renderer components by the `component` name their registry entries use. */
import type { ComponentType } from 'react';
import {
  ArrayDequeRenderer,
  ArrayListRenderer,
  ConcurrentHashMapRenderer,
  HashMapRenderer,
  HashSetRenderer,
  LinkedListRenderer,
  PriorityQueueRenderer,
  TreeMapRenderer,
  type RendererProps,
} from './Renderers';

/** Component name (registry `component`) → component. */
export const RENDERER_COMPONENTS: Readonly<Record<string, ComponentType<RendererProps<never>>>> = {
  HashMapRenderer,
  HashSetRenderer,
  ConcurrentHashMapRenderer,
  ArrayListRenderer,
  LinkedListRenderer,
  ArrayDequeRenderer,
  TreeMapRenderer,
  PriorityQueueRenderer,
};
