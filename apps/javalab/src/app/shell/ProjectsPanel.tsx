/** Left column: projects (sidebar order). Click opens the project's first board. */
import { Plus } from 'lucide-react';
import { uiClasses } from '@repo/platform/ui';
import { activeBoard, useWorkspace } from '../workspace';
import { InlineName } from './InlineName';

export function ProjectsPanel({ onError }: { onError: (message: string) => void }) {
  const projects = useWorkspace((s) => s.data.projects);
  const activeProjectId = useWorkspace((s) => activeBoard(s).projectId);
  const selectProject = useWorkspace((s) => s.selectProject);
  const createProject = useWorkspace((s) => s.createProject);
  const renameProject = useWorkspace((s) => s.renameProject);

  return (
    <nav
      aria-label="Projects"
      data-testid="projects-panel"
      className="flex w-48 shrink-0 flex-col gap-2 border-r border-slate-200 p-2 dark:border-slate-800"
    >
      <div className="flex items-center justify-between">
        <h2 className={uiClasses.sectionTitle}>Projects</h2>
        <button
          type="button"
          className={uiClasses.button}
          aria-label="New project"
          onClick={() => {
            const r = createProject();
            if (!r.ok) onError(r.reason);
          }}
        >
          <Plus size={12} />
        </button>
      </div>
      <ul className="flex flex-col gap-0.5">
        {projects.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              aria-current={p.id === activeProjectId ? 'true' : undefined}
              onClick={() => selectProject(p.id)}
              className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${
                p.id === activeProjectId
                  ? 'bg-indigo-50 font-medium text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <InlineName
                value={p.name}
                label="Project name"
                onRename={(n) => renameProject(p.id, n)}
                onError={onError}
                className="truncate"
              />
              <span className="text-slate-500 dark:text-slate-400">{p.boardIds.length}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
