/**
 * registry — public API. Lessons, patterns, LLD problems, rules, renderers and quizzes, one folder
 * per item (`entry.ts` + `files/**\/*.java` + `trace.json`), discovered automatically. See README.md.
 */
export {
  defineLesson,
  definePattern,
  defineLldProblem,
  defineRule,
  defineRenderer,
  defineQuiz,
  defineDebugItem,
  javaFiles,
  registryKit,
  REGISTRY_KINDS,
  type RegistryKind,
} from './kit';
export {
  buildRegistry,
  folderPathOf,
  type JavaLabRegistry,
  type RegistryEntry,
  type RegistryFolder,
} from './build';
export { registry, REGISTRY_FOLDERS } from './registry';
export { recordingTargets, targetsUnder, type RecordingTarget } from './recording';
export {
  allPaletteItems,
  filterPaletteItems,
  LESSON_TRACK_LABELS,
  PALETTE_FILTERS,
  PATTERN_CATEGORY_LABELS,
  type PaletteFilter,
  type PaletteItem,
  type PaletteListSection,
} from './palette';
