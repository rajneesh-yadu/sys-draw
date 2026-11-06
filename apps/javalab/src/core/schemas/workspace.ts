/**
 * JavaLab's saved workspace document: settings and projects (with tab order). Boards are stored
 * one row each next to it (platform persistence, scope 'javalab'). Versioned by `schemaVersion`.
 */
import { z } from 'zod';
import { JavaVersionSchema } from './board';

export const SettingsSchema = z.object({
  /** Java version of new boards. */
  defaultJavaVersion: JavaVersionSchema,
});
export type Settings = z.infer<typeof SettingsSchema>;

export const ProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  boardIds: z.array(z.string().min(1)),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const WorkspaceDocSchema = z.object({
  schemaVersion: z.number().int(),
  settings: SettingsSchema,
  projects: z.array(ProjectSchema),
});
export type WorkspaceDoc = z.infer<typeof WorkspaceDocSchema>;

export const DEFAULT_SETTINGS: Settings = { defaultJavaVersion: 21 };
