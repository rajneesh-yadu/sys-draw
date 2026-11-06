/** registry / renderers — discovery: every `<slug>/entry.ts` in this folder. Adding a folder is all it takes. See README.md. */
export const modules: Record<string, unknown> = import.meta.glob('./**/entry.ts', { eager: true });
