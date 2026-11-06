/** React access to the workspace store (provided by mount, or by tests). */
import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { WorkspaceState, WorkspaceStore } from './store';

export const WorkspaceContext = createContext<WorkspaceStore | null>(null);

export function useWorkspaceStore(): WorkspaceStore {
  const store = useContext(WorkspaceContext);
  if (!store) throw new Error('WorkspaceContext is missing (wrap the shell in its provider)');
  return store;
}

export function useWorkspace<T>(select: (s: WorkspaceState) => T): T {
  return useStore(useWorkspaceStore(), select);
}
