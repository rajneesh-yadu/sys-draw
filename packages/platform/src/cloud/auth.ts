/**
 * Cloud auth controller with owner-only / public access gating (React-free).
 * Backed by a vanilla Zustand store so both React UI and pure adapters can observe auth state.
 */
import type { Provider, SupabaseClient, User } from '@supabase/supabase-js';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { parseAccessMode } from './client';
import {
  DEFAULT_FREE_AUTH_PROVIDERS,
  type AccessCheckResult,
  type AccessMode,
  type CloudAuthProvider,
  type CloudAuthState,
  type CloudUser,
} from './types';

export interface CloudAuthDriver {
  getUser(): Promise<CloudUser | null>;
  checkAccess(): Promise<AccessCheckResult>;
  signInWithOAuth(provider: CloudAuthProvider, redirectTo?: string): Promise<void>;
  signOut(): Promise<void>;
  onAuthChange(cb: (user: CloudUser | null) => void): () => void;
}

export interface CloudAuthController {
  readonly store: StoreApi<CloudAuthState>;
  init(): Promise<CloudAuthState>;
  refreshAccess(): Promise<CloudAuthState>;
  signIn(
    provider: CloudAuthProvider,
    redirectTo?: string,
  ): Promise<{ ok: true } | { ok: false; error: string }>;
  signOut(): Promise<void>;
  dispose(): void;
}

export interface CloudAuthOptions {
  /** Initial fallback mode before `check_my_access` resolves (defaults to `'owner_only'`). */
  defaultMode?: AccessMode;
  enabledProviders?: readonly CloudAuthProvider[];
}

function mapSupabaseUser(user: User | null | undefined): CloudUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
        ? meta.name
        : null;
  const avatarUrl = typeof meta.avatar_url === 'string' ? meta.avatar_url : null;
  return {
    id: user.id,
    email: user.email ? user.email.toLowerCase() : null,
    displayName,
    avatarUrl,
  };
}

function parseAccessRpc(raw: unknown, fallbackMode: AccessMode): AccessCheckResult {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode = parseAccessMode(typeof rec.mode === 'string' ? rec.mode : fallbackMode);
  const authenticated = Boolean(rec.authenticated);
  const allowed = Boolean(rec.allowed);
  return { mode, authenticated, allowed };
}

/** Build a `CloudAuthDriver` wired to a live Supabase client + `check_my_access()` RPC. */
export function createSupabaseAuthDriver(
  client: SupabaseClient,
  fallbackMode: AccessMode = 'owner_only',
): CloudAuthDriver {
  return {
    async getUser() {
      const { data, error } = await client.auth.getSession();
      if (error) throw new Error(error.message);
      return mapSupabaseUser(data.session?.user);
    },
    async checkAccess() {
      const { data, error } = await client.rpc('check_my_access');
      if (error) throw new Error(error.message);
      return parseAccessRpc(data, fallbackMode);
    },
    async signInWithOAuth(provider, redirectTo) {
      const { error } = await client.auth.signInWithOAuth({
        provider: provider as Provider,
        ...(redirectTo ? { options: { redirectTo } } : {}),
      });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw new Error(error.message);
    },
    onAuthChange(cb) {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        cb(mapSupabaseUser(session?.user));
      });
      return () => data.subscription.unsubscribe();
    },
  };
}

/** Whether the current auth state allows entering the workspace UI. */
export function canEnterApp(state: CloudAuthState): boolean {
  if (state.status === 'unconfigured') return true;
  if (state.status === 'loading') return false;
  if (state.mode === 'public') return state.status !== 'denied';
  return state.status === 'allowed';
}

/** Create the auth controller. Pass `driver = null` when Supabase is unconfigured (local mode). */
export function createCloudAuth(
  driver: CloudAuthDriver | null,
  options: CloudAuthOptions = {},
): CloudAuthController {
  const defaultMode: AccessMode = options.defaultMode ?? 'owner_only';
  const enabledProviders: readonly CloudAuthProvider[] =
    options.enabledProviders && options.enabledProviders.length > 0
      ? [...options.enabledProviders]
      : DEFAULT_FREE_AUTH_PROVIDERS;

  const store = createStore<CloudAuthState>()(() => ({
    status: driver ? 'loading' : 'unconfigured',
    mode: defaultMode,
    user: null,
    enabledProviders,
    error: null,
  }));

  let unsubscribe: (() => void) | undefined;
  let disposed = false;

  async function evaluate(user: CloudUser | null): Promise<CloudAuthState> {
    if (!driver) return store.getState();
    try {
      const access = await driver.checkAccess();
      if (disposed) return store.getState();
      if (!user) {
        store.setState({
          status: 'signed_out',
          mode: access.mode,
          user: null,
          error: null,
        });
      } else if (!access.allowed) {
        store.setState({
          status: 'denied',
          mode: access.mode,
          user,
          error: null,
        });
      } else {
        store.setState({
          status: 'allowed',
          mode: access.mode,
          user,
          error: null,
        });
      }
    } catch (e) {
      if (disposed) return store.getState();
      const message = e instanceof Error ? e.message : String(e);
      // Fail closed in owner_only mode; allow offline guest fallback in public mode.
      store.setState({
        status: user ? (defaultMode === 'owner_only' ? 'denied' : 'signed_out') : 'signed_out',
        mode: store.getState().mode,
        user,
        error: message,
      });
    }
    return store.getState();
  }

  return {
    store,
    async init() {
      if (!driver) return store.getState();
      store.setState({ status: 'loading', error: null });
      if (!unsubscribe) {
        unsubscribe = driver.onAuthChange((nextUser) => {
          if (!disposed) void evaluate(nextUser);
        });
      }
      try {
        const user = await driver.getUser();
        return await evaluate(user);
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        store.setState({
          status: 'signed_out',
          user: null,
          error: message,
        });
        return store.getState();
      }
    },
    async refreshAccess() {
      if (!driver) return store.getState();
      const user = await driver.getUser();
      return evaluate(user);
    },
    async signIn(provider, redirectTo) {
      if (!driver) {
        return { ok: false, error: 'Cloud authentication is not configured.' };
      }
      if (!enabledProviders.includes(provider)) {
        return { ok: false, error: `Sign-in provider "${provider}" is not enabled.` };
      }
      try {
        store.setState({ error: null });
        await driver.signInWithOAuth(provider, redirectTo);
        return { ok: true };
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e);
        store.setState({ error });
        return { ok: false, error };
      }
    },
    async signOut() {
      if (!driver) return;
      await driver.signOut();
      store.setState({ status: 'signed_out', user: null, error: null });
    },
    dispose() {
      disposed = true;
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}
