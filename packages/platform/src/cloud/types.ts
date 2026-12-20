/**
 * Cloud auth, sync, and public board sharing types (React-free).
 * Shared by SysDraw, JavaLab, and the Supabase backend adapter.
 */
import type { StoreApi } from 'zustand/vanilla';
import type { Link, LinkStorage } from '../links';
import type { StorageAdapter, StorageWrite, StoredUi, StoredWorkspace } from '../persistence';

export const CLOUD_AUTH_PROVIDERS = [
  'google',
  'github',
  'linkedin_oidc',
  'twitter',
  'apple',
] as const;
export type CloudAuthProvider = (typeof CLOUD_AUTH_PROVIDERS)[number];

/** Free-tier OAuth providers enabled by default (Apple requires a paid developer membership). */
export const DEFAULT_FREE_AUTH_PROVIDERS: readonly CloudAuthProvider[] = [
  'google',
  'github',
  'linkedin_oidc',
  'twitter',
];

export const AUTH_PROVIDER_LABELS: Readonly<Record<CloudAuthProvider, string>> = {
  google: 'Google',
  github: 'GitHub',
  linkedin_oidc: 'LinkedIn',
  twitter: 'X',
  apple: 'Apple',
};

export const ACCESS_MODES = ['owner_only', 'public'] as const;
export type AccessMode = (typeof ACCESS_MODES)[number];

export type CloudAppScope = 'sysdraw' | 'javalab';
export type ProgressAppScope = 'learning' | 'sysdraw' | 'javalab';

export interface CloudUser {
  id: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface AccessCheckResult {
  mode: AccessMode;
  authenticated: boolean;
  allowed: boolean;
}

export type CloudAuthStatus = 'unconfigured' | 'loading' | 'signed_out' | 'denied' | 'allowed';

export interface CloudAuthState {
  status: CloudAuthStatus;
  mode: AccessMode;
  user: CloudUser | null;
  enabledProviders: readonly CloudAuthProvider[];
  error: string | null;
}

export type CloudSyncStatus = 'guest' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudSyncSnapshot {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  pendingChanges: number;
  error: string | null;
}

export interface SharedBoardRecord {
  id: string;
  appScope: CloudAppScope;
  kind: 'system' | 'code';
  name: string;
  problemId: string | null;
  schemaVersion: number;
  doc: unknown;
  layout: unknown;
  shareSlug: string;
  updatedAt: string;
}

export interface BoardShareState {
  boardId: string;
  isPublic: boolean;
  shareSlug: string | null;
}

export interface StoredProgressRecord {
  state: Record<string, unknown>;
  updatedAt: string;
}

/** Persistence contract implemented by the Supabase client backend (mockable in tests). */
export interface CloudSyncBackend {
  readWorkspace(userId: string, scope: CloudAppScope): Promise<StoredWorkspace | null>;
  writeWorkspace(userId: string, scope: CloudAppScope, change: StorageWrite): Promise<void>;
  replaceWorkspace(
    userId: string,
    scope: CloudAppScope,
    state: StoredWorkspace & { ui: StoredUi },
  ): Promise<void>;
  backupWorkspace(
    userId: string,
    scope: CloudAppScope,
    raw: unknown,
    reason: string,
  ): Promise<void>;
  readLinks(userId: string): Promise<unknown[]>;
  putLink(userId: string, link: Link): Promise<void>;
  removeLink(userId: string, id: string): Promise<void>;
  readProgress(userId: string, scope: ProgressAppScope): Promise<StoredProgressRecord | null>;
  writeProgress(
    userId: string,
    scope: ProgressAppScope,
    state: Record<string, unknown>,
  ): Promise<void>;
  getBoardShare(
    userId: string,
    scope: CloudAppScope,
    boardId: string,
  ): Promise<BoardShareState | null>;
  setBoardShare(
    userId: string,
    scope: CloudAppScope,
    boardId: string,
    input: { isPublic: boolean; shareSlug?: string },
  ): Promise<BoardShareState>;
  fetchSharedBoard(slug: string): Promise<SharedBoardRecord | null>;
}

export interface SyncedStorageAdapter extends StorageAdapter, LinkStorage {
  readonly status: StoreApi<CloudSyncSnapshot>;
  /** Pull or reconcile remote state and push any dirty local writes. */
  syncNow(): Promise<StoredWorkspace | null>;
  /** Wait for all queued background cloud pushes to settle. */
  flush(): Promise<void>;
  /** Detach auth listeners. */
  stop(): void;
}
