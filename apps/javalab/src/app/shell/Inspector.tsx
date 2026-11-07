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
      className="flex w-60 shrink-0 flex-col gap-3 border-l border-slate-200 p-3 text-xs dark:border-slate-800"
    >
      <h2 className={uiClasses.sectionTitle}>Board</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
        <dt className="text-slate-500">Name</dt>
        <dd className="truncate font-medium">{board.name}</dd>
        <dt className="text-slate-500">Kind</dt>
        <dd>code</dd>
        <dt className="text-slate-500">Mode</dt>
        <dd>{board.mode}</dd>
        <dt className="text-slate-500">Files</dt>
        <dd>{board.files.length}</dd>
        <dt className="text-slate-500">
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
      <p className="text-slate-500 dark:text-slate-400">
        Selecting a class or object will show its details here (J06).
      </p>
    </aside>
  );
}
