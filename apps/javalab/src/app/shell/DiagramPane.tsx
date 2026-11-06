/** Right half of the centre: the UML class diagram (diagram module, J05–J06). Placeholder in J01. */
import { activeBoard, useWorkspace } from '../workspace';

export function DiagramPane() {
  const files = useWorkspace((s) => activeBoard(s).files.length);
  return (
    <section
      aria-label="Class diagram"
      data-testid="diagram-pane"
      className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-1 bg-[radial-gradient(circle,_#cbd5e1_1px,_transparent_1px)] [background-size:16px_16px] p-4 text-center text-xs text-slate-500 dark:bg-[radial-gradient(circle,_#334155_1px,_transparent_1px)] dark:text-slate-400"
    >
      <p className="font-medium text-slate-600 dark:text-slate-300">Class diagram</p>
      <p>
        The UML view of {files} {files === 1 ? 'file' : 'files'} appears here once the parser (J05)
        and diagram (J06) land.
      </p>
    </section>
  );
}
