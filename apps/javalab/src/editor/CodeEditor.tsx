/**
 * The editor module's main component: file tree | open-file tabs + Monaco. Fully controlled —
 * files, diagnostics, breakpoints and the current step come in as props; every change goes out
 * through a callback so the app can turn it into an undoable board command.
 */
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { DispatchResult } from '@repo/platform';
import { uiClasses } from '@repo/platform/ui';
import type { Diagnostic, Range, SourceFile } from '@/core';
import {
  decorationsFor,
  errorCounts,
  markersFor,
  type Breakpoint,
  type EditorStep,
} from './decorations';
import { FileTree } from './FileTree';

const MonacoView = lazy(() => import('./monaco/MonacoView'));

/** Select `range` in `file` (opening its tab) each time `nonce` changes. */
export interface EditorReveal {
  file: string;
  range: Range;
  nonce: number;
}

export interface CodeEditorProps {
  /** Identifies the board; switching boards resets open tabs. */
  boardId: string;
  files: readonly SourceFile[];
  diagnostics: readonly Diagnostic[];
  breakpoints: readonly Breakpoint[];
  /** The trace player's position: opens that file and highlights the line. */
  currentStep?: EditorStep | null;
  theme: 'light' | 'dark';
  readOnly?: boolean;
  onChange(path: string, content: string): DispatchResult;
  onAddFile(path: string): DispatchResult;
  onRenameFile(from: string, to: string): DispatchResult;
  onDeleteFile(path: string): DispatchResult;
  onToggleBreakpoint(path: string, line: number): DispatchResult;
  /** Cmd/Ctrl+S on a file: the app formats it. */
  onSave(path: string): DispatchResult;
  onUndo?(): void;
  onRedo?(): void;
  canUndo?: boolean;
  canRedo?: boolean;
  onError(message: string): void;
  /** Select this code, e.g. after a click on a diagram box (J06). */
  reveal?: EditorReveal | null | undefined;
  /** The caret moved: file and 1-based line (the diagram highlights what is there). */
  onCursor?: ((path: string, line: number) => void) | undefined;
}

interface Tabs {
  boardId: string;
  open: string[];
  active: string | undefined;
}

/**
 * Open tabs follow the board: renamed files keep their tab (the app reports renames by calling
 * `onRenameFile`, and the tab list is repaired from the file list on the next render).
 */
export function CodeEditor(props: CodeEditorProps) {
  const { boardId, files, diagnostics, breakpoints, currentStep } = props;
  const paths = useMemo(() => files.map((f) => f.path), [files]);
  const [tabs, setTabs] = useState<Tabs>(() => initialTabs(boardId, paths));

  // Reset on board switch; drop tabs of deleted files; keep something open.
  let view = tabs;
  if (view.boardId !== boardId) view = initialTabs(boardId, paths);
  const open = view.open.filter((p) => paths.includes(p));
  let active = view.active !== undefined && paths.includes(view.active) ? view.active : open[0];
  if (active === undefined) active = paths[0];
  if (active !== undefined && !open.includes(active)) open.push(active);

  // The player's current file always wins.
  const stepFile = currentStep && paths.includes(currentStep.file) ? currentStep.file : undefined;
  useEffect(() => {
    if (stepFile) openTab(stepFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepFile, currentStep?.line]);

  // A reveal request (diagram click) opens its file.
  const revealFile =
    props.reveal && paths.includes(props.reveal.file) ? props.reveal.file : undefined;
  useEffect(() => {
    if (revealFile) openTab(revealFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealFile, props.reveal?.nonce]);

  function openTab(path: string) {
    setTabs({ boardId, open: open.includes(path) ? open : [...open, path], active: path });
  }
  function closeTab(path: string) {
    const rest = open.filter((p) => p !== path);
    const i = open.indexOf(path);
    setTabs({
      boardId,
      open: rest,
      active: path === active ? (rest[i] ?? rest[i - 1]) : active,
    });
  }
  const report = (r: DispatchResult) => {
    if (!r.ok) props.onError(r.reason);
    return r;
  };

  const file = files.find((f) => f.path === active);
  const counts = useMemo(() => errorCounts(diagnostics), [diagnostics]);
  const markers = useMemo(
    () => (active ? markersFor(diagnostics, active) : []),
    [diagnostics, active],
  );
  const decorations = useMemo(
    () => (active ? decorationsFor(active, breakpoints, currentStep) : []),
    [active, breakpoints, currentStep],
  );
  const fileErrors = active ? (counts[active] ?? 0) : 0;
  const totalErrors = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div data-testid="code-editor" className="flex min-h-0 flex-1">
      <FileTree
        paths={paths}
        activePath={active}
        errorCounts={counts}
        onOpen={openTab}
        onAdd={(p) => {
          const r = report(props.onAddFile(p));
          if (r.ok) setTabs({ boardId, open: [...open, p], active: p });
          return { ok: true };
        }}
        onRename={(from, to) => {
          const r = report(props.onRenameFile(from, to));
          if (r.ok) {
            setTabs({
              boardId,
              open: open.map((p) => (p === from ? to : p)),
              active: active === from ? to : active,
            });
          }
          return { ok: true };
        }}
        onDelete={(p) => {
          report(props.onDeleteFile(p));
          return { ok: true };
        }}
        onError={props.onError}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--bg-elevated)]">
        <div className="flex items-center border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div
            role="tablist"
            aria-label="Open files"
            className="flex min-w-0 flex-1 gap-px overflow-x-auto"
            onKeyDown={(e) => {
              const path = (e.target as HTMLElement).dataset.path;
              if (e.key === 'Delete' && path) {
                e.preventDefault();
                closeTab(path);
              }
            }}
          >
            {open.map((p) => (
              <div
                key={p}
                className={`group flex items-center gap-1.5 border-r border-[var(--border-hairline)] px-2.5 py-1.5 font-mono text-[11px] transition-colors duration-150 ${
                  p === active
                    ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)] shadow-[inset_0_-2px_0_var(--accent)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={p === active}
                  title={`${p} (Delete closes the tab)`}
                  aria-keyshortcuts="Delete"
                  data-path={p}
                  onClick={() => openTab(p)}
                  className={`cursor-pointer ${
                    (counts[p] ?? 0) > 0 ? 'underline decoration-[var(--status-danger)] decoration-wavy' : ''
                  }`}
                >
                  {p.slice(p.lastIndexOf('/') + 1)}
                </button>
                {/* A tablist may only hold tabs: the × is for the mouse; on the keyboard, Delete
                    on the tab closes it (J21 accessibility pass). */}
                <span
                  aria-hidden="true"
                  title={`Close ${p}`}
                  data-testid={`close-tab-${p}`}
                  className="cursor-pointer rounded px-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  onClick={() => closeTab(p)}
                >
                  ×
                </span>
              </div>
            ))}
          </div>
          {props.onUndo && (
            <div className="flex shrink-0 items-center gap-0.5 px-1.5">
              <button
                type="button"
                className={uiClasses.toolbarButton}
                disabled={!props.canUndo}
                onClick={props.onUndo}
                title="Undo board change"
              >
                Undo
              </button>
              <button
                type="button"
                className={uiClasses.toolbarButton}
                disabled={!props.canRedo}
                onClick={props.onRedo}
                title="Redo board change"
              >
                Redo
              </button>
            </div>
          )}
        </div>
        {file ? (
          <div className="min-h-0 flex-1" data-testid="editor-surface" data-path={file.path}>
            <Suspense fallback={<p className="p-3 text-xs text-slate-500">Loading editor…</p>}>
              <MonacoView
                boardId={boardId}
                path={file.path}
                value={file.content}
                knownPaths={paths}
                markers={markers}
                decorations={decorations}
                revealLine={currentStep?.file === file.path ? currentStep.line : undefined}
                theme={props.theme}
                readOnly={props.readOnly ?? false}
                onChange={(v) => report(props.onChange(file.path, v))}
                onToggleBreakpoint={(line) => report(props.onToggleBreakpoint(file.path, line))}
                onSave={() => report(props.onSave(file.path))}
                select={
                  props.reveal?.file === file.path
                    ? { range: props.reveal.range, nonce: props.reveal.nonce }
                    : undefined
                }
                onCursor={props.onCursor ? (line) => props.onCursor?.(file.path, line) : undefined}
              />
            </Suspense>
          </div>
        ) : (
          <p className="p-3 text-xs text-slate-500">
            {paths.length === 0
              ? 'This board has no files. Add one with + in the file tree.'
              : 'No file open.'}
          </p>
        )}
        <p
          data-testid="editor-status"
          className="flex gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]"
        >
          <span className={totalErrors > 0 ? uiClasses.badText : uiClasses.okText}>
            {totalErrors === 0
              ? 'No errors'
              : `${totalErrors} error${totalErrors === 1 ? '' : 's'} on this board`}
          </span>
          {fileErrors > 0 && <span>{fileErrors} in this file</span>}
          <span className="ml-auto">⌘/Ctrl+S formats · click the gutter for a breakpoint</span>
        </p>
      </div>
    </div>
  );
}

function initialTabs(boardId: string, paths: readonly string[]): Tabs {
  return { boardId, open: paths.slice(0, 1), active: paths[0] };
}
