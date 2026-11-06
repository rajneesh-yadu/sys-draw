/** registry / lessons — discovery: every `<track>/<slug>/entry.ts` in this folder and the trace.json files beside them. Adding a folder is all it takes. See README.md. */
export const modules: Record<string, unknown> = import.meta.glob('./**/entry.ts', { eager: true });
export const traces: Record<string, () => Promise<unknown>> = import.meta.glob('./**/trace.json', {
  import: 'default',
});
