/**
 * The saved code board (DATA-MODEL.md "Saved board"). J01 ships the fields a board needs to be
 * created, edited and saved, plus `lastTrace` / `lastTests` (J02).
 * The diagram layout is saved beside the board (workspace `layouts`, one row per board), not inside
 * it, so moving a box never rewrites the source files.
 */
import { z } from 'zod';
import { SourceFilesSchema } from './source';
import { LessonTrackSchema, LLD_STEP_IDS } from './registry';
import { TestResultSchema, TraceRefSchema } from './trace';

export const JAVA_VERSIONS = [17, 21] as const;
export const JavaVersionSchema = z.union([z.literal(17), z.literal(21)]);
export type JavaVersion = z.infer<typeof JavaVersionSchema>;

/** Modes (MODES-RULES.md); the controllers live in src/modes (J20). */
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
/**
 * Interview mode on an LLD problem board (J20, schema v4): a timed attempt. Follow-ups arrive at
 * fixed times (ms after the start); hints and the references stay hidden until it is finished.
 */
export const InterviewSchema = z.object({
  startedAt: z.string(),
  durationMs: z.number().int().positive(),
  /** When each follow-up arrives, in the problem's order. */
  schedule: z.array(z.object({ id: z.string().min(1), atMs: z.number().int().min(0) })),
  /** Set when the user finishes or the time runs out. */
  finishedAt: z.string().optional(),
  /** Rubric score at the finish. */
  score: z.number().min(0).max(100).optional(),
});
export type Interview = z.infer<typeof InterviewSchema>;

/** A run of a practice item's own tests (Debug, Refactor): what the checks read. */
export const PracticeRunSchema = z.object({
  at: z.string(),
  outcome: z.enum(['ok', 'compile-error', 'timeout']),
  results: z.array(TestResultSchema),
  /** The code exactly as tested. */
  files: SourceFilesSchema,
});
export type PracticeRun = z.infer<typeof PracticeRunSchema>;

/**
 * A random practice set (J21): Predict walks these quiz ids in order. `results` holds, per quiz
 * answered so far, whether the first answer was right. Optional, so v4 boards parse unchanged.
 */
export const PracticeSetSchema = z.object({
  /** A lesson track, or 'all' for a mixed set. */
  topic: z.union([LessonTrackSchema, z.literal('all')]),
  ids: z.array(z.string().min(1)).min(1, 'A practice set needs at least one question'),
  results: z.record(z.string(), z.boolean()),
});
export type PracticeSet = z.infer<typeof PracticeSetSchema>;

/**
 * What a non-LLD practice board is for (J20, schema v4): a lesson or pattern played in Learn
 * mode, a Predict quiz, a Debug item or a Refactor exercise (`id` = the pattern). Only what the
 * code does not hold is saved; the mode controllers derive everything else.
 */
export const PracticeSchema = z.object({
  kind: z.enum(['lesson', 'pattern', 'quiz', 'debug', 'refactor']),
  id: z.string().min(1),
  startedAt: z.string(),
  /** Learn and Predict: options chosen per quiz id, in order (the first is the first try). */
  answers: z.record(z.string(), z.array(z.string())),
  /** Learn: furthest trace step reached. */
  furthestStep: z.number().int().min(0).optional(),
  /** Hints revealed (Debug, Refactor). */
  hints: z.number().int().min(0),
  /** Debug and Refactor: the latest run of the item's own tests. */
  lastRun: PracticeRunSchema.optional(),
  /** Set once the success condition first held. */
  completedAt: z.string().optional(),
  /** Predict: the random practice set this question belongs to (J21). */
  set: PracticeSetSchema.optional(),
});
export type Practice = z.infer<typeof PracticeSchema>;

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
  /** Interview mode (J20, schema v4). */
  interview: InterviewSchema.optional(),
});
export type ProblemProgress = z.infer<typeof ProblemProgressSchema>;

/** Bottom-drawer tabs in their default order (J22: the order is per board). */
export const DRAWER_TABS = [
  'memory',
  'sequence',
  'collections',
  'threads',
  'console',
  'tests',
  'findings',
] as const;
export const DrawerTabSchema = z.enum(DRAWER_TABS);
export type DrawerTab = z.infer<typeof DrawerTabSchema>;

/** Share of the centre width the Coding pane may take (the rest is the Workflow pane). */
export const SPLIT_MIN = 0.2;
export const SPLIT_MAX = 0.8;
export const DEFAULT_SPLIT = 0.5;

/**
 * Workspace layout of one board (J22): side docks, Coding | Workflow split, drawer tabs. A view
 * setting like the diagram layout (not undoable); every field is optional and a bad value falls
 * back to the default instead of failing the board.
 */
export const ShellLayoutSchema = z.object({
  leftOpen: z.boolean().optional().catch(undefined),
  rightOpen: z.boolean().optional().catch(undefined),
  /** Coding pane share of the centre width, SPLIT_MIN … SPLIT_MAX. */
  split: z.number().min(SPLIT_MIN).max(SPLIT_MAX).optional().catch(undefined),
  /** The drawer tab shown on this board. */
  drawerTab: DrawerTabSchema.optional().catch(undefined),
  /** Drawer tab order; missing tabs are appended in default order when read. */
  drawerOrder: z.array(DrawerTabSchema).optional().catch(undefined),
});
export type ShellLayout = z.infer<typeof ShellLayoutSchema>;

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
  /** Learn / Predict / Debug / Refactor practice (J20, schema v4). */
  practice: PracticeSchema.optional(),
  /** Docks, split and drawer tab order (J22); no schema bump: optional. */
  shell: ShellLayoutSchema.optional().catch(undefined),
});
export type CodeBoard = z.infer<typeof CodeBoardSchema>;

/** Diagram box positions keyed by type FQN (`parking.ParkingLot`). The only saved diagram data. */
export const DiagramLayoutSchema = z.record(
  z.string(),
  z.object({ x: z.number(), y: z.number(), collapsed: z.boolean().optional() }),
);
export type DiagramLayout = z.infer<typeof DiagramLayoutSchema>;
