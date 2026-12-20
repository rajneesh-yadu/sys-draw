import { useState } from 'react';
import {
  createDexieAdapter,
  createSyncedStorageAdapter,
  type SharedBoardRecord,
} from '@repo/platform';
import { SharedBoardBanner } from '@repo/platform/ui';
import { STORAGE_SCOPE, type SourceFile } from '@/core';
import type { JavaLabCloudServices } from './cloud';
import type { UiPrefs } from './prefs';
import { boardPath } from './routes';
import { AppShell, type ShellRunner } from './shell';
import { openWorkspace, type ModeServices } from './workspace';

function extractSharedFiles(doc: unknown): SourceFile[] {
  if (!doc || typeof doc !== 'object') return [];
  const files = (doc as { files?: unknown }).files;
  if (!Array.isArray(files)) return [];
  return files.filter(
    (f): f is SourceFile =>
      Boolean(f) &&
      typeof f === 'object' &&
      typeof (f as { path?: unknown }).path === 'string' &&
      typeof (f as { content?: unknown }).content === 'string',
  );
}

export function SharedJavaLabView({
  base,
  shared,
  cloud,
  initialPrefs,
  runner,
  modes,
}: {
  base: string;
  shared: SharedBoardRecord;
  cloud: JavaLabCloudServices;
  initialPrefs: UiPrefs;
  runner?: ShellRunner;
  modes?: ModeServices;
}) {
  const [cloning, setCloning] = useState(false);
  const workspaceHref = base || '/';

  const handleClone = async () => {
    setCloning(true);
    try {
      const local = createDexieAdapter(undefined, { scope: STORAGE_SCOPE });
      const synced = createSyncedStorageAdapter(local, cloud.backend, {
        scope: 'javalab',
        auth: cloud.auth,
        syncOnAuthChange: false,
      });
      const session = await openWorkspace(synced);
      const files = extractSharedFiles(shared.doc);
      const res = session.store
        .getState()
        .createBoardFromFiles(`${shared.name} (copy)`, files);
      const newBoardId = session.store.getState().activeBoardId;
      if (res.ok) {
        await session.autosave.flush();
        await synced.flush();
      }
      await session.autosave.stop();
      synced.stop();
      window.location.assign(res.ok ? boardPath(base, newBoardId) : workspaceHref);
    } catch (e) {
      console.error('[javalab] Could not clone shared board:', e);
      setCloning(false);
    }
  };

  return (
    <AppShell
      base={base}
      syncUrl={false}
      initialPrefs={initialPrefs}
      cloud={cloud}
      {...(runner ? { runner } : {})}
      {...(modes ? { modes } : {})}
      topBanner={
        <SharedBoardBanner
          boardName={shared.name}
          cloning={cloning}
          onClone={() => void handleClone()}
          workspaceHref={workspaceHref}
        />
      }
    />
  );
}
