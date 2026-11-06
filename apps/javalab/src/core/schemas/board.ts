/**
 * The saved code board (DATA-MODEL.md "Saved board"). J01 ships the fields a board needs to be
 * created, edited and saved, plus `lastTrace` / `lastTests` (J02).
 * The diagram layout is saved beside the board (workspace `layouts`, one row per board), not inside
 * it, so moving a box never rewrites the source files.
 */
import { z } from 'zod';
import { SourceFilesSchema } from './source';
import { LLD_STEP_IDS } from './registry';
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
export type Snapshot = z.infer<typeof SnapshotSchema>;

/**
 * Progress on an LLD problem (J15, schema v3), saved on the problem's board. Everything the step
 * checks and the rubric need that is not in the code: answers, actors/use cases, follow-ups
 * started (with the snapshot taken just before), the latest full test run.
 */
export const ProblemProgressSchema = z.object({
  problemId: z.string().min(1),
  startedAt: z.string(),
  /** Answer per clarifying question, same order as the problem's questions. */
  answers: z.array(z.string()),
  /**
   * When the answers were confirmed: 'before-coding' (the code was still the starter) or
   * 'after-coding'. Absent = not yet.
   */
  clarified: z.enum(['before-coding', 'after-coding']).optional(),
  actors: z.array(z.string().min(1)),
  useCases: z.array(z.string().min(1)),
  /** The step shown open in the guide. */
  currentStep: z.enum(LLD_STEP_IDS),
  /** Steps with a manual check that the user ticked. */
  ticked: z.array(z.enum(LLD_STEP_IDS)),
  /** How many hints are revealed per step. */
  hints: z.partialRecord(z.enum(LLD_STEP_IDS), z.number().int().min(0)),
  /** Follow-ups started, in order; `snapshotId` is the board snapshot taken just before. */
  followUps: z.array(
    z.object({ id: z.string().min(1), startedAt: z.string(), snapshotId: z.string().min(1) }),
  ),
  /** Latest run of every problem test (visible, hidden, concurrency, follow-ups). */
  lastRun: z
    .object({
      at: z.string(),
      outcome: z.enum(['ok', 'compile-error', 'timeout']),
      results: z.array(TestResultSchema),
      /** The code exactly as tested, so the panel can say "code changed since". */
      files: SourceFilesSchema,
    })
    .optional(),
});
export type ProblemProgress = z.infer<typeof ProblemProgressSchema>;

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
  /** LLD problem progress (J15, schema v3); only on boards started from a problem. */
  problem: ProblemProgressSchema.optional(),
});
export type CodeBoard = z.infer<typeof CodeBoardSchema>;

/** Diagram box positions keyed by type FQN (`parking.ParkingLot`). The only saved diagram data. */
export const DiagramLayoutSchema = z.record(
  z.string(),
  z.object({ x: z.number(), y: z.number(), collapsed: z.boolean().optional() }),
);
export type DiagramLayout = z.infer<typeof DiagramLayoutSchema>;
