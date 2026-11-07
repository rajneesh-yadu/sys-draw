/**
 * The Monaco surface for one file at a time. One Monaco model per board file (URI
 * `inmemory://board/<boardId>/<path>`), so each file keeps its own cursor and text undo stack.
 * Everything it draws comes in as props; edits, gutter clicks and Cmd/Ctrl+S go out as callbacks.
 * Loaded lazily (React.lazy) so Monaco stays out of the main bundle and out of unit tests.
 */
import Editor, { type OnMount } from '@monaco-editor/react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { monaco } from './setup';
import type { MonacoViewProps } from './types';
import './editor.css';

type CodeEditor = Parameters<OnMount>[0];

const SEVERITY = {
  error: monaco.MarkerSeverity.Error,
  warning: monaco.MarkerSeverity.Warning,
  info: monaco.MarkerSeverity.Info,
} as const;

function modelUri(boardId: string, path: string): string {
  return `inmemory://board/${boardId}/${path}`;
}

export default function MonacoView(props: MonacoViewProps) {
  const { boardId, path, value, markers, decorations, revealLine, knownPaths, theme } = props;
  const editorRef = useRef<CodeEditor | null>(null);
  const decoRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  const cb = useRef(props);
  useLayoutEffect(() => {
    cb.current = props;
  });

  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
    decoRef.current = editor.createDecorationsCollection();
    editor.onMouseDown((e) => {
      if (
        e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
        e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS
      ) {
        const line = e.target.position?.lineNumber;
        if (line) cb.current.onToggleBreakpoint(line);
      }
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => cb.current.onSave());
    editor.onDidChangeCursorPosition((e) => cb.current.onCursor?.(e.position.lineNumber));
    syncAll();
    applySelect();
  };

  // Keep the model in step with the board (undo, diagram edits) without losing Monaco's undo.
  const syncValue = () => {
    const model = editorRef.current?.getModel();
    if (model && model.getValue() !== cb.current.value) {
      model.pushEditOperations(
        [],
        [{ range: model.getFullModelRange(), text: cb.current.value }],
        () => null,
      );
    }
  };
  const syncMarkers = () => {
    const model = editorRef.current?.getModel();
    if (!model) return;
    monaco.editor.setModelMarkers(
      model,
      'javalab',
      cb.current.markers.map((m) => ({ ...m, severity: SEVERITY[m.severity] })),
    );
  };
  const syncDecorations = () => {
    decoRef.current?.set(
      cb.current.decorations.map((d) => ({
        range: new monaco.Range(d.line, 1, d.line, 1),
        options:
          d.kind === 'breakpoint'
            ? {
                glyphMarginClassName: 'javalab-breakpoint',
                glyphMarginHoverMessage: { value: 'Breakpoint (click to remove)' },
              }
            : {
                isWholeLine: true,
                className: 'javalab-current-line',
                linesDecorationsClassName: 'javalab-current-line-gutter',
              },
      })),
    );
  };
  const syncAll = () => {
    syncValue();
    syncMarkers();
    syncDecorations();
  };

  // Select a range asked for from outside (diagram click). Our Range end is inclusive.
  const applySelect = () => {
    const s = cb.current.select;
    const editor = editorRef.current;
    if (!s || !editor) return;
    const r = s.range;
    const range = new monaco.Range(r.startLine, r.startColumn, r.endLine, r.endColumn + 1);
    editor.setSelection(range);
    editor.revealRangeInCenterIfOutsideViewport(range);
    editor.focus();
  };

  useEffect(syncAll, [path, value, markers, decorations]);
  useEffect(applySelect, [path, props.select?.nonce]);

  useEffect(() => {
    if (revealLine) editorRef.current?.revealLineInCenterIfOutsideViewport(revealLine);
  }, [path, revealLine]);

  // Drop models of files that no longer exist on this board (deleted or renamed).
  useEffect(() => {
    const prefix = modelUri(boardId, '');
    const keep = new Set(knownPaths.map((p) => modelUri(boardId, p)));
    for (const model of monaco.editor.getModels()) {
      const uri = model.uri.toString(true);
      if (uri.startsWith(prefix) && !keep.has(uri) && model !== editorRef.current?.getModel()) {
        model.dispose();
      }
    }
  }, [boardId, knownPaths]);

  return (
    <Editor
      path={modelUri(boardId, path)}
      defaultLanguage="java"
      language="java"
      value={value}
      theme={theme === 'dark' ? 'vs-dark' : 'vs'}
      onMount={onMount}
      onChange={(v) => {
        if (v !== undefined && v !== cb.current.value) cb.current.onChange(v);
      }}
      options={{
        glyphMargin: true,
        minimap: { enabled: false },
        fontSize: 12,
        tabSize: 4,
        insertSpaces: true,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        readOnly: props.readOnly ?? false,
        renderLineHighlight: 'line',
        // the dimmed number of the line after the final newline fails contrast checks (J21)
        renderFinalNewline: 'off',
      }}
      loading={<p className="p-3 text-xs text-slate-500">Loading editor…</p>}
    />
  );
}
