import { describe, expect, it, vi } from 'vitest';
import { createMemoryLinkStorage, type Link } from '../links';
import {
  createMemoryAdapter,
  type StorageWrite,
  type StoredUi,
  type StoredWorkspace,
} from '../persistence';
import {
  buildShareUrl,
  canEnterApp,
  createCloudAuth,
  createCloudClient,
  createSyncedStorageAdapter,
  DEFAULT_FREE_AUTH_PROVIDERS,
  fetchPublicSharedBoard,
  generateShareSlug,
  isValidShareSlug,
  parseAccessMode,
  parseEnabledProviders,
  publishBoardShare,
  readCloudConfig,
  unpublishBoardShare,
  type AccessCheckResult,
  type BoardShareState,
  type CloudAppScope,
  type CloudAuthDriver,
  type CloudSyncBackend,
  type CloudUser,
  type SharedBoardRecord,
} from './index';

const OWNER_USER: CloudUser = {
  id: 'user-owner-1',
  email: 'owner@algokram.com',
  displayName: 'Rajneesh',
  avatarUrl: null,
};

const OTHER_USER: CloudUser = {
  id: 'user-stranger-2',
  email: 'stranger@example.com',
  displayName: 'Stranger',
  avatarUrl: null,
};

function makeDriver(opts: {
  initialUser?: CloudUser | null;
  access: (user: CloudUser | null) => AccessCheckResult | Promise<AccessCheckResult>;
}) {
  let currentUser: CloudUser | null = opts.initialUser ?? null;
  const listeners = new Set<(u: CloudUser | null) => void>();
  const signInCalls: { provider: string; redirectTo?: string | undefined }[] = [];

  const driver: CloudAuthDriver & {
    emitUser(user: CloudUser | null): void;
    signInCalls: typeof signInCalls;
  } = {
    signInCalls,
    async getUser() {
      return currentUser;
    },
    async checkAccess() {
      return opts.access(currentUser);
    },
    async signInWithOAuth(provider, redirectTo) {
      signInCalls.push({ provider, redirectTo });
    },
    async signOut() {
      currentUser = null;
    },
    onAuthChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    emitUser(user) {
      currentUser = user;
      for (const cb of listeners) cb(user);
    },
  };
  return driver;
}

function makeMockBackend() {
  const workspaces = new Map<string, StoredWorkspace>();
  const links = new Map<string, Link[]>();
  const shares = new Map<string, BoardShareState>();
  const sharedBySlug = new Map<string, SharedBoardRecord>();
  const backups: { userId: string; scope: CloudAppScope; reason: string; raw: unknown }[] = [];
  let failWritesWith: Error | null = null;

  const key = (u: string, s: CloudAppScope) => `${u}:${s}`;

  const backend: CloudSyncBackend & {
    workspaces: typeof workspaces;
    backups: typeof backups;
    sharedBySlug: typeof sharedBySlug;
    setFailWrites(err: Error | null): void;
    writeCount: number;
    replaceCount: number;
  } = {
    workspaces,
    backups,
    sharedBySlug,
    writeCount: 0,
    replaceCount: 0,
    setFailWrites(err) {
      failWritesWith = err;
    },
    async readWorkspace(userId, scope) {
      const ws = workspaces.get(key(userId, scope));
      return ws ? structuredClone(ws) : null;
    },
    async writeWorkspace(userId, scope, change: StorageWrite) {
      if (failWritesWith) throw failWritesWith;
      backend.writeCount++;
      const cur = workspaces.get(key(userId, scope)) ?? { workspace: {}, boards: [] };
      const boards = new Map(cur.boards.map((b) => [b.id, b]));
      for (const b of change.put) boards.set(b.id, structuredClone(b));
      for (const id of change.remove) boards.delete(id);
      workspaces.set(key(userId, scope), {
        workspace: structuredClone(change.workspace),
        boards: [...boards.values()],
        ui: structuredClone(change.ui),
      });
    },
    async replaceWorkspace(userId, scope, state: StoredWorkspace & { ui: StoredUi }) {
      if (failWritesWith) throw failWritesWith;
      backend.replaceCount++;
      workspaces.set(key(userId, scope), structuredClone(state));
    },
    async backupWorkspace(userId, scope, raw, reason) {
      backups.push({ userId, scope, raw: structuredClone(raw), reason });
    },
    async readLinks(userId) {
      return structuredClone(links.get(userId) ?? []);
    },
    async putLink(userId, link) {
      const list = (links.get(userId) ?? []).filter((l) => l.id !== link.id);
      list.push(structuredClone(link));
      links.set(userId, list);
    },
    async removeLink(userId, id) {
      links.set(
        userId,
        (links.get(userId) ?? []).filter((l) => l.id !== id),
      );
    },
    async readProgress() {
      return null;
    },
    async writeProgress() {},
    async getBoardShare(userId, scope, boardId) {
      return shares.get(`${userId}:${scope}:${boardId}`) ?? null;
    },
    async setBoardShare(userId, scope, boardId, input) {
      const existing = shares.get(`${userId}:${scope}:${boardId}`);
      const next: BoardShareState = {
        boardId,
        isPublic: input.isPublic,
        shareSlug: input.shareSlug ?? existing?.shareSlug ?? null,
      };
      shares.set(`${userId}:${scope}:${boardId}`, next);
      return next;
    },
    async fetchSharedBoard(slug) {
      return sharedBySlug.get(slug) ?? null;
    },
  };
  return backend;
}

function makeLocalStorage(initial: StoredWorkspace | null = null) {
  const mem = createMemoryAdapter(initial);
  const linkMem = createMemoryLinkStorage();
  return {
    ...mem,
    readLinks: linkMem.readLinks,
    putLink: linkMem.putLink,
    removeLink: linkMem.removeLink,
    mem,
    linkMem,
  };
}

describe('cloud config & provider parsing', () => {
  it('defaults access mode to owner_only and parses public', () => {
    expect(parseAccessMode(undefined)).toBe('owner_only');
    expect(parseAccessMode('')).toBe('owner_only');
    expect(parseAccessMode('unknown')).toBe('owner_only');
    expect(parseAccessMode('PUBLIC')).toBe('public');
  });

  it('parses enabled providers, deduplicates, ignores unknown keys, and defaults to free providers', () => {
    expect(parseEnabledProviders(undefined)).toEqual([...DEFAULT_FREE_AUTH_PROVIDERS]);
    expect(parseEnabledProviders('google, github, linkedin_oidc, twitter, apple')).toEqual([
      'google',
      'github',
      'linkedin_oidc',
      'twitter',
      'apple',
    ]);
    expect(parseEnabledProviders('GOOGLE, bogus, google, twitter')).toEqual(['google', 'twitter']);
    expect(parseEnabledProviders('invalid-only')).toEqual([...DEFAULT_FREE_AUTH_PROVIDERS]);
  });

  it('returns null config and client when Supabase env vars are missing', () => {
    expect(readCloudConfig({})).toBeNull();
    expect(readCloudConfig({ VITE_SUPABASE_URL: 'https://demo.supabase.co' })).toBeNull();
    expect(createCloudClient('', '')).toBeNull();
    expect(
      readCloudConfig({
        VITE_SUPABASE_URL: 'https://demo.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'anon-key',
        VITE_ACCESS_MODE: 'owner_only',
        VITE_AUTH_PROVIDERS: 'google,github,linkedin_oidc',
      }),
    ).toEqual({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key',
      accessMode: 'owner_only',
      providers: ['google', 'github', 'linkedin_oidc'],
    });
  });
});

describe('cloud auth controller (owner_only vs public gate)', () => {
  it('allows entry immediately when unconfigured (local dev / tests)', async () => {
    const auth = createCloudAuth(null);
    const state = await auth.init();
    expect(state.status).toBe('unconfigured');
    expect(canEnterApp(state)).toBe(true);
    const res = await auth.signIn('google');
    expect(res.ok).toBe(false);
    auth.dispose();
  });

  it('blocks signed-out users and uninvited emails in owner_only mode, allows owner email', async () => {
    const driver = makeDriver({
      initialUser: null,
      access: (user) => ({
        mode: 'owner_only',
        authenticated: Boolean(user),
        allowed: user?.email === OWNER_USER.email,
      }),
    });
    const auth = createCloudAuth(driver, {
      defaultMode: 'owner_only',
      enabledProviders: ['google', 'github', 'linkedin_oidc', 'twitter'],
    });

    const signedOut = await auth.init();
    expect(signedOut.status).toBe('signed_out');
    expect(canEnterApp(signedOut)).toBe(false);

    // Rejects disabled provider (apple not enabled in list)
    const disabledAttempt = await auth.signIn('apple');
    expect(disabledAttempt.ok).toBe(false);

    // Allows enabled provider
    const okAttempt = await auth.signIn('linkedin_oidc', 'https://labs.algokram.com/sysdraw');
    expect(okAttempt).toEqual({ ok: true });
    expect(driver.signInCalls).toEqual([
      { provider: 'linkedin_oidc', redirectTo: 'https://labs.algokram.com/sysdraw' },
    ]);

    // Uninvited user signs in -> denied
    driver.emitUser(OTHER_USER);
    await vi.waitFor(() => expect(auth.store.getState().status).toBe('denied'));
    expect(canEnterApp(auth.store.getState())).toBe(false);

    // Owner signs in -> allowed
    driver.emitUser(OWNER_USER);
    await vi.waitFor(() => expect(auth.store.getState().status).toBe('allowed'));
    expect(canEnterApp(auth.store.getState())).toBe(true);

    // Sign out returns to signed_out
    await auth.signOut();
    expect(auth.store.getState().status).toBe('signed_out');
    expect(canEnterApp(auth.store.getState())).toBe(false);
    auth.dispose();
  });

  it('allows guest access when policy mode flips to public', async () => {
    const driver = makeDriver({
      initialUser: null,
      access: (user) => ({ mode: 'public', authenticated: Boolean(user), allowed: true }),
    });
    const auth = createCloudAuth(driver, { defaultMode: 'owner_only' });
    const state = await auth.init();
    expect(state.mode).toBe('public');
    expect(state.status).toBe('signed_out');
    expect(canEnterApp(state)).toBe(true);
    auth.dispose();
  });
});

describe('synced storage adapter (local-first + Supabase sync)', () => {
  const sampleBoard = { id: 'b1', board: { id: 'b1', name: 'RAG Design' }, layout: { x: 1 } };
  const sampleWorkspace: StoredWorkspace = {
    workspace: { schemaVersion: 1, projects: [{ id: 'p1', name: 'Main', boardIds: ['b1'] }] },
    boards: [sampleBoard],
    ui: { activeBoardId: 'b1' },
  };

  it('stays strictly local when signed out (guest mode)', async () => {
    const driver = makeDriver({
      initialUser: null,
      access: () => ({ mode: 'public', authenticated: false, allowed: true }),
    });
    const auth = createCloudAuth(driver);
    await auth.init();

    const local = makeLocalStorage();
    const backend = makeMockBackend();
    const adapter = createSyncedStorageAdapter(local, backend, { scope: 'sysdraw', auth });

    await adapter.write({
      workspace: sampleWorkspace.workspace,
      put: [sampleBoard],
      remove: [],
      ui: { activeBoardId: 'b1' },
    });
    await adapter.flush();

    expect(adapter.status.getState().status).toBe('guest');
    expect(backend.writeCount).toBe(0);
    expect((await local.read())?.boards).toHaveLength(1);
    adapter.stop();
    auth.dispose();
  });

  it('pulls remote workspace into local cache on read and pushes dirty writes', async () => {
    const driver = makeDriver({
      initialUser: OWNER_USER,
      access: () => ({ mode: 'owner_only', authenticated: true, allowed: true }),
    });
    const auth = createCloudAuth(driver);
    await auth.init();

    const local = makeLocalStorage();
    const backend = makeMockBackend();
    backend.workspaces.set(`${OWNER_USER.id}:sysdraw`, structuredClone(sampleWorkspace));

    const adapter = createSyncedStorageAdapter(local, backend, { scope: 'sysdraw', auth });
    const loaded = await adapter.read();
    expect(loaded?.boards[0]?.id).toBe('b1');
    expect((await local.read())?.boards[0]?.id).toBe('b1');
    expect(adapter.status.getState().status).toBe('synced');

    // Local write saves immediately and syncs to cloud in background
    const updatedBoard = { id: 'b2', board: { id: 'b2', name: 'Agentic Copilot' } };
    await adapter.write({
      workspace: sampleWorkspace.workspace,
      put: [updatedBoard],
      remove: [],
      ui: { activeBoardId: 'b2' },
    });
    await adapter.flush();

    expect(backend.writeCount).toBe(1);
    expect(backend.workspaces.get(`${OWNER_USER.id}:sysdraw`)?.boards).toHaveLength(2);
    expect(adapter.status.getState().status).toBe('synced');

    // Link sync
    const link: Link = {
      id: 'lnk-1',
      from: { app: 'sysdraw', boardId: 'b1', nodeId: 'node_api' },
      to: { app: 'javalab', boardId: 'jb1' },
      createdAt: '2026-12-20T00:00:00Z',
    };
    await adapter.putLink(link);
    await adapter.flush();
    expect(await backend.readLinks(OWNER_USER.id)).toHaveLength(1);

    await adapter.removeLink('lnk-1');
    await adapter.flush();
    expect(await backend.readLinks(OWNER_USER.id)).toHaveLength(0);

    adapter.stop();
    auth.dispose();
  });

  it('preserves local writes when offline and reconciles on syncNow()', async () => {
    const driver = makeDriver({
      initialUser: OWNER_USER,
      access: () => ({ mode: 'owner_only', authenticated: true, allowed: true }),
    });
    const auth = createCloudAuth(driver);
    await auth.init();

    const local = makeLocalStorage();
    const backend = makeMockBackend();
    backend.setFailWrites(new Error('TypeError: Failed to fetch (network offline)'));

    const adapter = createSyncedStorageAdapter(local, backend, { scope: 'javalab', auth });
    await adapter.write({
      workspace: sampleWorkspace.workspace,
      put: [sampleBoard],
      remove: [],
      ui: { activeBoardId: 'b1' },
    });
    await adapter.flush();

    expect(adapter.status.getState().status).toBe('offline');
    expect((await local.read())?.boards[0]?.id).toBe('b1');

    // Come back online and sync
    backend.setFailWrites(null);
    await adapter.syncNow();
    expect(adapter.status.getState().status).toBe('synced');
    expect(backend.workspaces.get(`${OWNER_USER.id}:javalab`)?.boards[0]?.id).toBe('b1');

    adapter.stop();
    auth.dispose();
  });

  it('hydrates remote workspace automatically when a user signs in mid-session', async () => {
    const driver = makeDriver({
      initialUser: null,
      access: (u) => ({ mode: 'owner_only', authenticated: Boolean(u), allowed: Boolean(u) }),
    });
    const auth = createCloudAuth(driver);
    await auth.init();

    const local = makeLocalStorage();
    const backend = makeMockBackend();
    backend.workspaces.set(`${OWNER_USER.id}:sysdraw`, structuredClone(sampleWorkspace));
    const onRemoteHydrated = vi.fn();

    const adapter = createSyncedStorageAdapter(local, backend, {
      scope: 'sysdraw',
      auth,
      onRemoteHydrated,
    });

    driver.emitUser(OWNER_USER);
    await vi.waitFor(() => expect(onRemoteHydrated).toHaveBeenCalledTimes(1));
    expect(onRemoteHydrated.mock.calls[0]?.[0]?.boards[0]?.id).toBe('b1');

    adapter.stop();
    auth.dispose();
  });
});

describe('public board sharing helpers', () => {
  it('generates valid slugs, publishes/unpublishes, and validates slugs before fetching', async () => {
    const slug = generateShareSlug();
    expect(slug).toHaveLength(10);
    expect(isValidShareSlug(slug)).toBe(true);
    expect(isValidShareSlug('bad slug!')).toBe(false);
    expect(isValidShareSlug('ab')).toBe(false);

    const backend = makeMockBackend();
    const published = await publishBoardShare(backend, OWNER_USER.id, 'sysdraw', 'b1');
    expect(published.isPublic).toBe(true);
    expect(published.shareSlug).toBeTruthy();
    expect(buildShareUrl('https://labs.algokram.com/', '/sysdraw', published.shareSlug!)).toBe(
      `https://labs.algokram.com/sysdraw/share/${published.shareSlug}`,
    );

    // Re-publishing reuses the existing slug
    const republished = await publishBoardShare(
      backend,
      OWNER_USER.id,
      'sysdraw',
      'b1',
      published.shareSlug,
    );
    expect(republished.shareSlug).toBe(published.shareSlug);

    const unpublished = await unpublishBoardShare(backend, OWNER_USER.id, 'sysdraw', 'b1');
    expect(unpublished.isPublic).toBe(false);

    const record: SharedBoardRecord = {
      id: 'b1',
      appScope: 'sysdraw',
      kind: 'system',
      name: 'Enterprise RAG',
      problemId: 'problem.ai-enterprise-rag',
      schemaVersion: 1,
      doc: { id: 'b1' },
      layout: null,
      shareSlug: published.shareSlug!,
      updatedAt: '2026-12-20T00:00:00Z',
    };
    backend.sharedBySlug.set(published.shareSlug!, record);

    expect(await fetchPublicSharedBoard(backend, 'INVALID SLUG')).toBeNull();
    expect(await fetchPublicSharedBoard(backend, published.shareSlug!.toUpperCase())).toEqual(
      record,
    );
  });
});
