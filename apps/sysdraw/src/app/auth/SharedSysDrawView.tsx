import { useState } from 'react';
import { createSyncedStorageAdapter, type SharedBoardRecord } from '@repo/platform';
import { SharedBoardBanner } from '@repo/platform/ui';
import { createDexieAdapter, openWorkspace } from '@/persistence';
import { workspaceStore, type Board, type BoardLayout } from '@/store';
import { AppShell } from '../index';
import type { SysDrawCloudServices } from './cloud';

export function SharedSysDrawView({
  shared,
  cloud,
  workspaceHref,
}: {
  shared: SharedBoardRecord;
  cloud: SysDrawCloudServices;
  workspaceHref: string;
}) {
  const [cloning, setCloning] = useState(false);

  const handleClone = async () => {
    setCloning(true);
    try {
      const local = createDexieAdapter();
      const adapter = createSyncedStorageAdapter(local, cloud.backend, {
        scope: 'sysdraw',
        auth: cloud.auth,
        syncOnAuthChange: false,
      });
      const session = await openWorkspace(workspaceStore, adapter);
      const board = structuredClone(shared.doc) as Board;
      const layout = (shared.layout ?? { groupFrames: {} }) as BoardLayout;
      const cloned: Board = {
        ...board,
        id: `board_shared_${shared.shareSlug}_${Date.now()}`,
        name: `${board.name || shared.name} (copy)`,
      };
      const res = workspaceStore.getState().importBoards({
        boards: [cloned],
        layouts: { [cloned.id]: layout },
      });
      if (res.ok) {
        await session.autosave.flush();
        await adapter.flush();
      }
      await session.autosave.stop();
      adapter.stop();
      window.location.assign(workspaceHref);
    } catch (e) {
      console.error('[sysdraw] Could not clone shared board:', e);
      setCloning(false);
    }
  };

  return (
    <AppShell
      cloud={cloud}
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
