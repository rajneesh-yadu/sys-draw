/**
 * The board's files as a package tree: add a file (in the root or a package), rename and delete
 * files. Names are typed inline; Enter commits, Escape cancels.
 */
import { useId, useRef, useState } from 'react';
import type { DispatchResult } from '@repo/platform';
import { uiClasses } from '@repo/platform/ui';
import { buildFileTree, folderOf, normalizeNewPath, type TreeFolder } from './paths';

export interface FileTreeProps {
  paths: readonly string[];
  activePath: string | undefined;
  errorCounts: Record<string, number>;
  onOpen(path: string): void;
  onAdd(path: string): DispatchResult;
  onRename(from: string, to: string): DispatchResult;
  onDelete(path: string): DispatchResult;
  onError(message: string): void;
}

type Editing = { kind: 'add'; folder: string } | { kind: 'rename'; path: string } | null;

export function FileTree(props: FileTreeProps) {
  const { paths, activePath, errorCounts, onOpen } = props;
  const [editing, setEditing] = useState<Editing>(null);
  const idBase = useId();
  const tree = buildFileTree(paths.map((path) => ({ path })));

  const commit = (text: string) => {
    const e = editing;
    setEditing(null);
    if (!e || text.trim() === '') return;
    const r =
      e.kind === 'add'
        ? props.onAdd(normalizeNewPath(text, e.folder))
        : props.onRename(e.path, normalizeNewPath(text, folderOf(e.path)));
    if (!r.ok) props.onError(r.reason);
  };

  const input = (label: string, initial: string) => (
    <NameInput
      label={label}
      initial={initial}
      onCommit={commit}
      onCancel={() => setEditing(null)}
    />
  );

  const renderFolder = (folder: TreeFolder, depth: number) => (
    <ul role="group" className="space-y-px">
      {folder.folders.map((f) => (
        <li
          key={f.path}
          role="treeitem"
          aria-expanded
          aria-labelledby={`pkgk-${idBase}-${f.path} pkg-${idBase}-${f.path}`}
        >
          <div
            className="group flex items-center gap-1 text-slate-500"
            style={{ paddingLeft: depth * 10 }}
          >
            <span aria-hidden>▾</span>
            <span id={`pkgk-${idBase}-${f.path}`} className="sr-only">
              package
            </span>
            <span
              id={`pkg-${idBase}-${f.path}`}
              className="truncate"
              title={`package ${f.path.replace(/\//g, '.')}`}
            >
              {f.name}
            </span>
            <button
              type="button"
              className="ml-auto hidden rounded px-1 hover:bg-slate-200 group-hover:inline dark:hover:bg-slate-800"
              aria-label={`New file in ${f.path}`}
              title="New file in this package"
              onClick={() => setEditing({ kind: 'add', folder: f.path })}
            >
              +
            </button>
          </div>
          {renderFolder(f, depth + 1)}
          {editing?.kind === 'add' && editing.folder === f.path && (
            <div style={{ paddingLeft: (depth + 1) * 10 }}>{input('New file name', '')}</div>
          )}
        </li>
      ))}
      {folder.files.map((file) => {
        const errors = errorCounts[file.path] ?? 0;
        if (editing?.kind === 'rename' && editing.path === file.path) {
          return (
            <li key={file.path} role="treeitem" style={{ paddingLeft: depth * 10 }}>
              {input(`Rename ${file.path}`, file.name.replace(/\.java$/, ''))}
            </li>
          );
        }
        return (
          <li
            key={file.path}
            role="treeitem"
            aria-selected={file.path === activePath}
            aria-label={file.path}
            className={`group flex items-center gap-1 rounded-md px-1 transition-colors duration-150 ${
              file.path === activePath
                ? 'bg-[var(--accent-tint)] font-medium text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
            style={{ paddingLeft: depth * 10 }}
          >
            <button
              type="button"
              className="min-h-6 min-w-0 flex-1 truncate text-left font-mono"
              onClick={() => onOpen(file.path)}
              onDoubleClick={() => setEditing({ kind: 'rename', path: file.path })}
              title={file.path}
            >
              {file.name}
            </button>
            {errors > 0 && (
              <span className={`${uiClasses.badText} text-[10px]`} aria-label={`${errors} errors`}>
                {errors}
              </span>
            )}
            <button
              type="button"
              className="hidden rounded px-1 hover:bg-slate-300 group-hover:inline dark:hover:bg-slate-700"
              aria-label={`Rename ${file.path}`}
              title="Rename"
              onClick={() => setEditing({ kind: 'rename', path: file.path })}
            >
              ✎
            </button>
            <button
              type="button"
              className="hidden rounded px-1 hover:bg-slate-300 group-hover:inline dark:hover:bg-slate-700"
              aria-label={`Delete ${file.path}`}
              title="Delete"
              onClick={() => {
                const r = props.onDelete(file.path);
                if (!r.ok) props.onError(r.reason);
              }}
            >
              ×
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <nav
      aria-label="Files"
      className="flex w-44 shrink-0 flex-col overflow-auto border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[11px]"
    >
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className={uiClasses.sectionTitle}>Files</span>
        <button
          type="button"
          className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="New file"
          title='New file — type "Name" or "pkg/Name" (packages become folders)'
          onClick={() => setEditing({ kind: 'add', folder: '' })}
        >
          +
        </button>
      </div>
      <div role="tree" aria-label="Board files">
        {editing?.kind === 'add' && editing.folder === '' && input('New file name', '')}
        {renderFolder(tree, 0)}
      </div>
    </nav>
  );
}

function NameInput({
  label,
  initial,
  onCommit,
  onCancel,
}: {
  label: string;
  initial: string;
  onCommit(text: string): void;
  onCancel(): void;
}) {
  const [draft, setDraft] = useState(initial);
  const done = useRef(false);
  const finish = (fn: () => void) => {
    if (done.current) return;
    done.current = true;
    fn();
  };
  return (
    <input
      aria-label={label}
      autoFocus
      className={`${uiClasses.field} font-mono`}
      value={draft}
      placeholder="pkg/Name"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(() => onCommit(draft))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(() => onCommit(draft));
        if (e.key === 'Escape') finish(onCancel);
      }}
    />
  );
}
