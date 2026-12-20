/**
 * SysDraw cloud bootstrap: reads Vite env vars, initializes Supabase auth/backend,
 * and parses `/sysdraw/share/<slug>` routes. Zero-config when env vars are absent.
 */
import {
  createCloudAuth,
  createCloudClient,
  createSupabaseAuthDriver,
  createSupabaseBackend,
  readCloudConfig,
  type CloudAuthController,
  type CloudSyncBackend,
  type SyncedStorageAdapter,
} from '@repo/platform';

export interface SysDrawCloudServices {
  auth: CloudAuthController;
  backend: CloudSyncBackend | null;
  sync?: SyncedStorageAdapter | undefined;
}

export const SYSDRAW_HOST_PREFIX = '/sysdraw';

export function sysdrawBasePath(pathname: string): string {
  return pathname === SYSDRAW_HOST_PREFIX || pathname.startsWith(`${SYSDRAW_HOST_PREFIX}/`)
    ? SYSDRAW_HOST_PREFIX
    : '';
}

export function shareSlugFromPath(pathname: string): string | undefined {
  const rest = pathname.slice(sysdrawBasePath(pathname).length);
  const m = /^\/share\/([^/]+)\/?$/.exec(rest);
  if (!m?.[1]) return undefined;
  try {
    return decodeURIComponent(m[1]).trim().toLowerCase() || undefined;
  } catch {
    return undefined;
  }
}

export async function initSysDrawCloud(
  env: Readonly<Record<string, string | undefined>> = import.meta.env as Record<
    string,
    string | undefined
  >,
): Promise<SysDrawCloudServices> {
  const cfg = readCloudConfig(env);
  if (!cfg) {
    return { auth: createCloudAuth(null), backend: null };
  }
  const client = createCloudClient(cfg.url, cfg.anonKey);
  if (!client) {
    return { auth: createCloudAuth(null), backend: null };
  }
  const auth = createCloudAuth(createSupabaseAuthDriver(client, cfg.accessMode), {
    defaultMode: cfg.accessMode,
    enabledProviders: cfg.providers,
  });
  await auth.init();
  return {
    auth,
    backend: createSupabaseBackend(client),
  };
}
