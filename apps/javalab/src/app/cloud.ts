/**
 * JavaLab cloud bootstrap: reads Vite env vars and initializes Supabase auth/backend.
 * Zero-config when env vars are omitted (local dev & unit tests).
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

export interface JavaLabCloudServices {
  auth: CloudAuthController;
  backend: CloudSyncBackend | null;
  sync?: SyncedStorageAdapter | undefined;
}

export async function initJavaLabCloud(
  env: Readonly<Record<string, string | undefined>> = import.meta.env as Record<
    string,
    string | undefined
  >,
): Promise<JavaLabCloudServices> {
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
