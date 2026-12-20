/** Right column: properties of the active code board. */
import { uiClasses } from '@repo/platform/ui';
import { JAVA_VERSIONS, JavaVersionSchema } from '@/core';
import { activeBoard, useWorkspace } from '../workspace';

export function Inspector({ onError }: { onError: (message: string) => void }) {
  const board = useWorkspace(activeBoard);
  const setJavaVersion = useWorkspace((s) => s.setJavaVersion);

  return (
    <aside
      aria-label="Inspector"
      data-testid="inspector"
      className="flex w-64 shrink-0 flex-col gap-3.5 bg-[var(--bg-elevated)] p-3.5 text-xs"
    >
      <h2 className={uiClasses.sectionTitle}>Board</h2>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 p-3">
        <dt className="text-[var(--text-muted)]">Name</dt>
        <dd className="truncate font-medium text-[var(--text-primary)]">{board.name}</dd>
        <dt className="text-[var(--text-muted)]">Kind</dt>
        <dd className="text-[var(--text-secondary)]">code</dd>
        <dt className="text-[var(--text-muted)]">Mode</dt>
        <dd className="text-[var(--text-secondary)]">{board.mode}</dd>
        <dt className="text-[var(--text-muted)]">Files</dt>
        <dd className="tabular-nums text-[var(--text-secondary)]">{board.files.length}</dd>
        <dt className="text-[var(--text-muted)]">
          <label htmlFor="java-version">Java</label>
        </dt>
        <dd>
          <select
            id="java-version"
            className={uiClasses.field}
            value={board.javaVersion}
            onChange={(e) => {
              const v = JavaVersionSchema.safeParse(Number(e.target.value));
              if (!v.success) return;
              const r = setJavaVersion(board.id, v.data);
              if (!r.ok) onError(r.reason);
            }}
          >
            {JAVA_VERSIONS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </dd>
      </dl>
      <p className="leading-relaxed text-[var(--text-muted)]">
        Selecting a class or object will show its details here (J06).
      </p>
    </aside>
  );
}
