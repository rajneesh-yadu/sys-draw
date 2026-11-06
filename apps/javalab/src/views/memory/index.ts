/** views / memory — public API. Memory view: stack frames with locals; heap objects with reference arrows; String pool and static bands; collectable objects greyed. See README.md. */
export { MemoryView } from './MemoryView';
export {
  memoryModel,
  type Arrow,
  type Cell,
  type FrameView,
  type MemoryModel,
  type MonitorView,
  type ObjectView,
  type ThreadView,
} from './model';
