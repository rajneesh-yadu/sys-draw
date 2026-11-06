/**
 * Local progress (MODES.md: "scores, attempts and time per problem are stored locally"): the
 * platform progress tracker (M01) bound to SysDraw's localStorage key.
 */
import {
  browserProgressStorage as platformBrowserStorage,
  createProgressStore as platformCreateProgressStore,
  type ProgressStorage,
  type ProgressStore,
} from '@repo/platform';

export {
  AttemptSchema,
  emptyProgress,
  formatDuration,
  memoryProgressStorage,
  MIN_ATTEMPT_MS,
  parseProgress,
  PROGRESS_MIGRATIONS,
  PROGRESS_SCHEMA_VERSION,
  ProgressFileSchema,
  progressSummary,
  type Attempt,
  type LoadOutcome,
  type ProgressFile,
  type ProgressState,
  type ProgressStorage,
  type ProgressStore,
  type SubjectProgress,
} from '@repo/platform';

export const PROGRESS_STORAGE_KEY = 'sysdraw.progress';

/** localStorage when available (else in memory); errors (quota, privacy mode) are ignored. */
export function browserProgressStorage(key = PROGRESS_STORAGE_KEY): ProgressStorage {
  return platformBrowserStorage(key);
}

export function createProgressStore(
  storage: ProgressStorage = browserProgressStorage(),
): ProgressStore {
  return platformCreateProgressStore(storage);
}
