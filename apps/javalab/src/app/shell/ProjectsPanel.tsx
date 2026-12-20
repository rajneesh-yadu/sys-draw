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
      className="flex w-48 shrink-0 flex-col gap-2 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
    >
      <div className="flex items-center justify-between">
        <h2 className={uiClasses.sectionTitle}>Projects</h2>
        <button
          type="button"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer"
          aria-label="New project"
          onClick={() => {
            const r = createProject();
            if (!r.ok) onError(r.reason);
          }}
        >
          <Plus size={13} />
        </button>
      </div>
      <ul className="flex flex-col gap-0.5">
        {projects.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              aria-current={p.id === activeProjectId ? 'true' : undefined}
              onClick={() => selectProject(p.id)}
              className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors duration-150 cursor-pointer ${
                p.id === activeProjectId
                  ? 'bg-[var(--accent-tint)] font-semibold text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <InlineName
                value={p.name}
                label="Project name"
                onRename={(n) => renameProject(p.id, n)}
                onError={onError}
                className="truncate"
              />
              <span className="text-[11px] tabular-nums text-[var(--text-muted)]">{p.boardIds.length}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
