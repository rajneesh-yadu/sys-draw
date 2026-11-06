/**
 * The saved code board (DATA-MODEL.md "Saved board"). J01 ships the fields a board needs to be
 * created, edited and saved, plus `lastTrace` / `lastTests` (J02).
 * The diagram layout is saved beside the board (workspace `layouts`, one row per board), not inside
 * it, so moving a box never rewrites the source files.
 */
import { z } from 'zod';
import { SourceFilesSchema } from './source';
import { TestResultSchema, TraceRefSchema } from './trace';

export const JAVA_VERSIONS = [17, 21] as const;
export const JavaVersionSchema = z.union([z.literal(17), z.literal(21)]);
export type JavaVersion = z.infer<typeof JavaVersionSchema>;

/** Modes (MODES-RULES.md). Controllers arrive in J20; a board only remembers which one it is in. */
export const MODE_IDS = [
  'learn',
  'sandbox',
  'guided-lld',
  'interview',
  'debug',
  'predict',
  'refactor',
] as const;
export const ModeIdSchema = z.enum(MODE_IDS);
export type ModeId = z.infer<typeof ModeIdSchema>;

export const BreakpointSchema = z.object({
  file: z.string().min(1),
  line: z.number().int().min(1),
});

export const SnapshotSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  at: z.string(),
  files: SourceFilesSchema,
});

export const CodeBoardSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  kind: z.literal('code'),
  name: z.string().min(1).max(120),
  javaVersion: JavaVersionSchema,
  /** Source of truth: diagram, model and traces are all derived from these. */
  files: SourceFilesSchema,
  mode: ModeIdSchema,
  problemId: z.string().optional(),
  lessonId: z.string().optional(),
  breakpoints: z.array(BreakpointSchema),
  snapshots: z.array(SnapshotSchema),
  /** The most recent run of this board (J02, schema v2). */
  lastTrace: TraceRefSchema.optional(),
  lastTests: z.array(TestResultSchema).optional(),
});
export type CodeBoard = z.infer<typeof CodeBoardSchema>;

/** Diagram box positions keyed by type FQN (`parking.ParkingLot`). The only saved diagram data. */
export const DiagramLayoutSchema = z.record(
  z.string(),
  z.object({ x: z.number(), y: z.number(), collapsed: z.boolean().optional() }),
);
export type DiagramLayout = z.infer<typeof DiagramLayoutSchema>;
