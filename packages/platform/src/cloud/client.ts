/**
 * Supabase client factory and env config parsers (React-free).
 * Returns null cleanly when env vars are missing so local dev and tests run zero-config.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ACCESS_MODES,
  CLOUD_AUTH_PROVIDERS,
  DEFAULT_FREE_AUTH_PROVIDERS,
  type AccessMode,
  type CloudAuthProvider,
} from './types';

export interface CloudConfig {
  url: string;
  anonKey: string;
  accessMode: AccessMode;
  providers: readonly CloudAuthProvider[];
}

const VALID_PROVIDER_SET = new Set<string>(CLOUD_AUTH_PROVIDERS);
const VALID_ACCESS_MODE_SET = new Set<string>(ACCESS_MODES);

/** Parse `VITE_ACCESS_MODE`; defaults safely to `'owner_only'`. */
export function parseAccessMode(raw?: string | null): AccessMode {
  const normalized = raw?.trim().toLowerCase();
  if (normalized && VALID_ACCESS_MODE_SET.has(normalized)) {
    return normalized as AccessMode;
  }
  return 'owner_only';
}

/**
 * Parse `VITE_AUTH_PROVIDERS` (comma-separated Supabase OAuth provider keys).
 * Falls back to the free providers (`google, github, linkedin_oidc, twitter`) when blank.
 */
export function parseEnabledProviders(raw?: string | null): CloudAuthProvider[] {
  if (!raw || raw.trim().length === 0) {
    return [...DEFAULT_FREE_AUTH_PROVIDERS];
  }
  const seen = new Set<CloudAuthProvider>();
  for (const token of raw.split(',')) {
    const key = token.trim().toLowerCase();
    if (VALID_PROVIDER_SET.has(key)) {
      seen.add(key as CloudAuthProvider);
    }
  }
  return seen.size > 0 ? [...seen] : [...DEFAULT_FREE_AUTH_PROVIDERS];
}

/** Read cloud config from a Vite-style env object. Returns `null` when Supabase is unconfigured. */
export function readCloudConfig(
  env: Readonly<Record<string, string | undefined>>,
): CloudConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return {
    url,
    anonKey,
    accessMode: parseAccessMode(env.VITE_ACCESS_MODE),
    providers: parseEnabledProviders(env.VITE_AUTH_PROVIDERS),
  };
}

/** Create a browser Supabase client, or `null` when URL / anon key are not provided. */
export function createCloudClient(
  url?: string | null,
  anonKey?: string | null,
): SupabaseClient | null {
  const cleanUrl = url?.trim();
  const cleanKey = anonKey?.trim();
  if (!cleanUrl || !cleanKey) return null;
  return createClient(cleanUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}
