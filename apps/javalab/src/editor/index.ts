/** editor — public API. Monaco multi-file editor: file tree, tabs, diagnostics markers, current-step highlight, breakpoints. See README.md. */
export { CodeEditor, type CodeEditorProps } from './CodeEditor';
export { FileTree, type FileTreeProps } from './FileTree';
export type { MonacoViewProps } from './monaco/types';
export {
  markersFor,
  decorationsFor,
  toggleBreakpoint,
  errorCounts,
  type Breakpoint,
  type EditorStep,
  type MarkerSpec,
  type MarkerSeverity,
  type DecorationSpec,
} from './decorations';
export {
  buildFileTree,
  folderOf,
  newFileContent,
  normalizeNewPath,
  packageOf,
  pathProblem,
  typeNameOf,
  type TreeFile,
  type TreeFolder,
} from './paths';
export { formatJava } from './format';
export {
  declaredPackage,
  maskJava,
  renameTypeInFile,
  scanJava,
  setPackage,
  type CharKind,
} from './java-text';
export { stubDiagnostics } from './stub-diagnostics';
