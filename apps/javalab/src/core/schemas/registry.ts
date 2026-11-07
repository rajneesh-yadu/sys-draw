/**
 * Registry entry schemas (DATA-MODEL.md "Registry entries"). J03 binds them to the platform
 * registry kit as defineLesson / definePattern / defineLldProblem / defineRule / defineRenderer /
 * defineQuiz. Ids follow the conventions in the spec: `lesson.<track>.<slug>`, `pattern.<slug>`,
 * `lld.<slug>`, `rule.<slug>`, `renderer.<slug>`, `quiz.<slug>`.
 */
import { z } from 'zod';
import { RangeSchema, RelationKindSchema, type CodeModel } from './code-model';
import { FqnSchema, SourceFilesSchema } from './source';

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const idOf = (prefix: string, example: string) =>
  z.string().regex(new RegExp(`^${prefix}\\.${SLUG}$`), `must look like "${example}"`);

export const LESSON_TRACKS = [
  'core',
  'oop',
  'collections',
  'concurrency',
  'jvm',
  'modern',
] as const;
export const LessonTrackSchema = z.enum(LESSON_TRACKS);
export type LessonTrack = z.infer<typeof LessonTrackSchema>;

export const LessonIdSchema = z
  .string()
  .regex(
    new RegExp(`^lesson\\.(${LESSON_TRACKS.join('|')})\\.${SLUG}$`),
    'must look like "lesson.collections.hashmap-internals"',
  );
export const PatternIdSchema = idOf('pattern', 'pattern.strategy');
export const LldProblemIdSchema = idOf('lld', 'lld.parking-lot');
export const RuleIdSchema = idOf('rule', 'rule.switch-on-type');
export type RuleId = z.infer<typeof RuleIdSchema>;
export const RendererIdSchema = idOf('renderer', 'renderer.hashmap');
export const QuizIdSchema = idOf('quiz', 'quiz.string-pool-01');
export const DebugItemIdSchema = idOf('debug', 'debug.parking-npe');
/** Any registry id (for `related` links). */
export const RegistryIdSchema = z
  .string()
  .regex(
    new RegExp(`^(lesson\\.[a-z]+|pattern|lld|rule|renderer|quiz|debug)\\.${SLUG}$`),
    'must be a registry id like "pattern.strategy"',
  );

export const LevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/** Path of a recorded trace inside the entry's folder, e.g. 'trace.json'. */
const TracePathSchema = z.string().regex(/\.json$/, 'must be a path to a .json trace');
const nonEmpty = (what: string) => z.string().trim().min(1, `${what} is required`);

function uniqueBy<T>(key: (x: T) => string, what: string) {
  return (items: T[], ctx: z.RefinementCtx) => {
    const seen = new Set<string>();
    items.forEach((x, i) => {
      const k = key(x);
      if (seen.has(k))
        ctx.addIssue({ code: 'custom', path: [i], message: `Duplicate ${what} "${k}"` });
      seen.add(k);
    });
  };
}

// ---------- Quiz ----------

export const QuizSchema = z
  .object({
    id: QuizIdSchema,
    kind: z.enum(['predict-output', 'mcq', 'spot-the-bug']),
    prompt: nonEmpty('prompt'),
    files: SourceFilesSchema.optional(),
    options: z.array(z.string().min(1)).optional(),
    answer: nonEmpty('answer'),
    explanation: nonEmpty('explanation'),
    trace: TracePathSchema.optional(),
    /**
     * Question bank (J21): the lesson that explains the answer. Stand-alone quizzes link one
     * whenever the lesson exists; lesson predict quizzes leave it out (their lesson owns them).
     */
    lesson: LessonIdSchema.optional(),
    /** Question bank (J21): the track, for quizzes whose lesson is not written yet. */
    topic: LessonTrackSchema.optional(),
  })
  .superRefine((q, ctx) => {
    const track = q.lesson?.split('.')[1];
    if (track && q.topic && LessonIdSchema.safeParse(q.lesson).success && track !== q.topic) {
      ctx.addIssue({
        code: 'custom',
        path: ['topic'],
        message: `Topic is "${q.topic}" but the linked lesson is in track "${track}"`,
      });
    }
    if (q.kind === 'mcq' && (q.options?.length ?? 0) < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'An mcq needs at least 2 options',
      });
    }
    if (q.options && !q.options.includes(q.answer)) {
      ctx.addIssue({
        code: 'custom',
        path: ['answer'],
        message: `Answer "${q.answer}" is not one of the options`,
      });
    }
  });
export type Quiz = z.infer<typeof QuizSchema>;

// ---------- Lesson ----------

export const LessonSchema = z
  .object({
    id: LessonIdSchema,
    title: nonEmpty('title'),
    track: LessonTrackSchema,
    level: LevelSchema,
    files: SourceFilesSchema.refine((f) => f.length > 0, 'A lesson needs at least one file'),
    trace: TracePathSchema,
    /** Narration keyed by step number (kept out of the trace so text changes need no re-record). */
    narration: z
      .array(z.object({ step: z.number().int().min(0), text: nonEmpty('text') }))
      .superRefine(uniqueBy((n) => String(n.step), 'narration step')),
    predict: z.array(QuizSchema).optional(),
    interviewQs: z.array(z.string().min(1)),
  })
  .superRefine((l, ctx) => {
    const track = l.id.split('.')[1];
    // Only when the id itself is well-formed (its own message already covers the other case).
    if (LessonIdSchema.safeParse(l.id).success && track !== l.track) {
      ctx.addIssue({
        code: 'custom',
        path: ['id'],
        message: `Id is in track "${track}" but track is "${l.track}"`,
      });
    }
  });
export type Lesson = z.infer<typeof LessonSchema>;

// ---------- Pattern ----------

export const PATTERN_CATEGORIES = [
  'creational',
  'structural',
  'behavioral',
  'microservice-java',
  'principle',
] as const;

/**
 * A Refactor-mode exercise (J18): working code that does not use the pattern yet, to be turned
 * into it while the behaviour tests stay green. Every test file compiles against the starter
 * too (goal tests check the new shape with reflection), so the whole suite runs at every step.
 */
export const RefactorExerciseSchema = z.object({
  title: nonEmpty('title'),
  /** What to do, naming the types the goal tests look for. */
  prompt: nonEmpty('prompt'),
  hints: z.array(z.string().min(1)),
  /** Working code without the pattern. */
  starter: SourceFilesSchema.refine((f) => f.length > 0, 'A refactor needs starter code'),
  /** JUnit tests of behaviour: pass on the starter and must stay green. */
  keepGreen: SourceFilesSchema.refine((f) => f.length > 0, 'A refactor needs keep-green tests'),
  /** JUnit tests of the target design: at least one fails on the starter; all pass when done. */
  goal: SourceFilesSchema.refine((f) => f.length > 0, 'A refactor needs goal tests'),
  /**
   * Design checks on the refactored CodeModel: a rule id that must report nothing, or
   * 'pattern:<slug>' (a detected pattern, J14) that must be found.
   */
  checks: z.array(
    z
      .string()
      .regex(
        new RegExp(`^(rule\\.${SLUG}|pattern:${SLUG})$`),
        'must be a rule id or "pattern:<slug>"',
      ),
  ),
  /** One refactored version that passes everything. */
  solution: SourceFilesSchema.refine((f) => f.length > 0, 'A refactor needs a solution'),
});
export type RefactorExercise = z.infer<typeof RefactorExerciseSchema>;

export const PatternSchema = z.object({
  id: PatternIdSchema,
  name: nonEmpty('name'),
  category: z.enum(PATTERN_CATEGORIES),
  intent: nonEmpty('intent'),
  problem: nonEmpty('problem'),
  roles: z
    .array(z.object({ name: nonEmpty('role name'), responsibility: nonEmpty('responsibility') }))
    .superRefine(uniqueBy((r) => r.name, 'role')),
  /** Minimal code; the structure diagram is derived from it. */
  structure: SourceFilesSchema,
  example: SourceFilesSchema,
  trace: TracePathSchema,
  whenToUse: z.array(z.string().min(1)),
  whenNotToUse: z.array(z.string().min(1)),
  javaVariants: z.array(
    z.object({ name: nonEmpty('variant name'), note: z.string(), files: SourceFilesSchema }),
  ),
  related: z.array(RegistryIdSchema),
  detect: RuleIdSchema.optional(),
  interviewQs: z.array(z.string().min(1)),
  /** Refactor-mode exercise (J18); the completeness test requires one per pattern. */
  refactor: RefactorExerciseSchema.optional(),
});
export type Pattern = z.infer<typeof PatternSchema>;

// ---------- LLD problem ----------

/** The nine steps of the LLD workflow (LLD-WORKFLOW.md), in order. */
export const LLD_STEP_IDS = [
  'clarify',
  'actors',
  'entities',
  'relationships',
  'behaviour',
  'patterns',
  'implement',
  'concurrency',
  'extend',
] as const;

/** What proves a guided step is done; J15 implements the checks. */
export const StepCheckSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('clarified') }),
  z.object({ kind: z.literal('use-cases'), min: z.number().int().min(1) }),
  z.object({ kind: z.literal('types-exist'), types: z.array(z.string().min(1)).min(1) }),
  z.object({
    kind: z.literal('relations-exist'),
    relations: z
      .array(z.object({ from: z.string().min(1), to: z.string().min(1), kind: RelationKindSchema }))
      .min(1),
  }),
  z.object({
    kind: z.literal('methods-exist'),
    methods: z.array(z.object({ type: z.string().min(1), name: z.string().min(1) })).min(1),
  }),
  z.object({ kind: z.literal('no-findings'), rules: z.array(RuleIdSchema).min(1) }),
  z.object({ kind: z.literal('pattern-used'), pattern: PatternIdSchema }),
  z.object({ kind: z.literal('tests-pass'), tests: z.enum(['visible', 'hidden', 'all']) }),
  /** At least `min` follow-ups started, with their tests passing (J15). */
  z.object({ kind: z.literal('follow-ups'), min: z.number().int().min(1) }),
  z.object({ kind: z.literal('manual') }),
]);
export type StepCheck = z.infer<typeof StepCheckSchema>;

export const GuidedStepSchema = z.object({
  id: z.enum(LLD_STEP_IDS),
  title: nonEmpty('title'),
  instructions: nonEmpty('instructions'),
  hints: z.array(z.string().min(1)),
  check: StepCheckSchema,
});
export type GuidedStep = z.infer<typeof GuidedStepSchema>;

/**
 * Rubric checks: 'tests' (visible + hidden + concurrency), 'tests:hidden', 'tests:concurrency',
 * 'clarified', 'rules:no-errors', 'followup-files:<max files changed>[:<follow-up id>]' (without
 * an id: every follow-up), a rule id (no findings of that rule), or 'pattern:<slug>' (detected).
 */
export const RubricCheckSchema = z
  .string()
  .regex(
    new RegExp(
      `^(tests|tests:hidden|tests:concurrency|clarified|rules:no-errors|followup-files:\\d+(?::${SLUG})?|rule\\.${SLUG}|pattern:${SLUG})$`,
    ),
    'must be "tests", "tests:hidden", "tests:concurrency", "clarified", "rules:no-errors", "followup-files:<n>[:<follow-up id>]", a rule id or "pattern:<slug>"',
  );

const slugSchema = (what: string) =>
  z.string().regex(new RegExp(`^${SLUG}$`), `${what} must be a slug like "new-vehicle"`);

export const ClarifyingQuestionSchema = z
  .object({
    q: nonEmpty('question'),
    defaultAnswer: z.string(),
    /** Answers to pick from (J15); the default must be one of them. Free text when absent. */
    options: z.array(z.string().min(1)).min(2).optional(),
  })
  .superRefine((c, ctx) => {
    if (c.options && !c.options.includes(c.defaultAnswer)) {
      ctx.addIssue({
        code: 'custom',
        path: ['defaultAnswer'],
        message: `Default "${c.defaultAnswer}" is not one of the options`,
      });
    }
  });
export type ClarifyingQuestion = z.infer<typeof ClarifyingQuestionSchema>;

export const FollowUpSchema = z.object({
  /** Slug, used by rubric checks (`followup-files:2:new-vehicle`) and saved progress. */
  id: slugSchema('follow-up id'),
  title: nonEmpty('title'),
  prompt: nonEmpty('prompt'),
  /** JUnit tests the follow-up adds (copied onto the board when it starts). */
  tests: SourceFilesSchema.refine((f) => f.length > 0, 'A follow-up needs at least one test'),
});
export type FollowUp = z.infer<typeof FollowUpSchema>;

export const ReferenceSolutionSchema = z.object({
  name: nonEmpty('name'),
  /** The solution before any follow-up. */
  files: SourceFilesSchema,
  notes: z.string(),
  /** What the solution adds or replaces for each follow-up, applied in this order (J15). */
  followUps: z
    .array(
      z.object({ id: slugSchema('follow-up id'), files: SourceFilesSchema, notes: z.string() }),
    )
    .optional(),
});
export type ReferenceSolution = z.infer<typeof ReferenceSolutionSchema>;

export const LldProblemSchema = z
  .object({
    id: LldProblemIdSchema,
    title: nonEmpty('title'),
    level: LevelSchema,
    tags: z.array(z.string().min(1)),
    requirements: z.object({
      functional: z.array(z.string().min(1)),
      nonFunctional: z.array(z.string().min(1)),
      outOfScope: z.array(z.string().min(1)),
    }),
    clarifyingQuestions: z.array(ClarifyingQuestionSchema),
    /** Suggestions for step 2 (actors and use cases), J15. */
    actors: z.array(z.string().min(1)).optional(),
    useCases: z.array(z.string().min(1)).optional(),
    steps: z.array(GuidedStepSchema).superRefine((steps, ctx) => {
      uniqueBy<GuidedStep>((s) => s.id, 'step')(steps, ctx);
      const order = steps.map((s) => LLD_STEP_IDS.indexOf(s.id));
      if (order.some((o, i) => i > 0 && o < order[i - 1]!)) {
        ctx.addIssue({
          code: 'custom',
          message: `Steps must follow the order ${LLD_STEP_IDS.join(' → ')}`,
        });
      }
    }),
    starter: SourceFilesSchema,
    tests: z.object({
      visible: SourceFilesSchema,
      hidden: SourceFilesSchema,
      /** Hidden tests that check thread safety (rubric `tests:concurrency`), J15. */
      concurrency: SourceFilesSchema.optional(),
    }),
    rubric: z
      .array(
        z.object({
          id: nonEmpty('rubric id'),
          weight: z.number().positive(),
          check: RubricCheckSchema,
        }),
      )
      .superRefine((items, ctx) => {
        uniqueBy<{ id: string }>((r) => r.id, 'rubric item')(items, ctx);
        const total = items.reduce((sum, r) => sum + r.weight, 0);
        if (items.length > 0 && Math.abs(total - 100) > 1e-9) {
          ctx.addIssue({ code: 'custom', message: `Rubric weights add up to ${total}, not 100` });
        }
      }),
    followUps: z.array(FollowUpSchema).superRefine(uniqueBy((f) => f.id, 'follow-up')),
    referenceSolutions: z.array(ReferenceSolutionSchema),
  })
  .superRefine((p, ctx) => {
    const ids = new Set(p.followUps.map((f) => f.id));
    p.rubric.forEach((r, i) => {
      const m = /^followup-files:\d+:(.+)$/.exec(r.check);
      if (m && !ids.has(m[1]!)) {
        ctx.addIssue({
          code: 'custom',
          path: ['rubric', i, 'check'],
          message: `No follow-up "${m[1]}"`,
        });
      }
    });
    p.referenceSolutions.forEach((s, i) =>
      (s.followUps ?? []).forEach((f, j) => {
        if (!ids.has(f.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['referenceSolutions', i, 'followUps', j, 'id'],
            message: `No follow-up "${f.id}"`,
          });
        }
      }),
    );
  });
export type LldProblem = z.infer<typeof LldProblemSchema>;

// ---------- Rule ----------

export const FindingSchema = z.object({
  ruleId: RuleIdSchema,
  severity: z.enum(['info', 'warn', 'error']),
  message: nonEmpty('message'),
  file: z.string().min(1),
  range: RangeSchema,
  /** FQNs of the types involved (highlighted in the diagram). */
  types: z.array(FqnSchema),
  suggestPattern: PatternIdSchema.optional(),
});
export type Finding = z.infer<typeof FindingSchema>;

export type RuleCheck = (model: CodeModel) => Finding[];

export const RuleSchema = z.object({
  id: RuleIdSchema,
  title: nonEmpty('title'),
  severity: z.enum(['info', 'warn', 'error']),
  principle: z.enum(['SRP', 'OCP', 'LSP', 'ISP', 'DIP', 'encapsulation', 'java', 'oop']).optional(),
  check: z.custom<RuleCheck>(
    (v) => typeof v === 'function',
    'check must be a function (model) => Finding[]',
  ),
  explain: nonEmpty('explain'),
  fixHint: nonEmpty('fixHint'),
  suggestPattern: PatternIdSchema.optional(),
  /**
   * Java fixtures (J14): `failing` gives exactly the findings in `expect` (`path:line` of each
   * finding's start, any order), `passing` gives none. Loaded from `files/failing` and
   * `files/passing` in the rule's folder.
   */
  fixtures: z
    .object({
      failing: SourceFilesSchema.refine((f) => f.length > 0, 'failing fixture has no files'),
      passing: SourceFilesSchema.refine((f) => f.length > 0, 'passing fixture has no files'),
      expect: z
        .array(z.string().regex(/^.+\.java:\d+$/, 'must look like "fees/Fee.java:12"'))
        .min(1, 'the failing fixture must expect at least one finding'),
    })
    .optional(),
});
export type Rule = z.infer<typeof RuleSchema>;

// ---------- Debug item (J20) ----------

/**
 * Practice topics (J20): the lesson tracks plus patterns and LLD. Every lesson, quiz, pattern,
 * LLD problem and debug item belongs to one, so the Progress page can name weak topics.
 */
export const TOPIC_IDS = [...LESSON_TRACKS, 'patterns', 'lld'] as const;
export const TopicIdSchema = z.enum(TOPIC_IDS);
export type TopicId = z.infer<typeof TopicIdSchema>;

/** What kind of bug a Debug item hides (MODES-RULES.md, Debug mode). */
export const BUG_KINDS = [
  'npe',
  'equals-hashcode',
  'concurrent-modification',
  'deadlock',
  'memory-leak',
  'wrong-pattern',
  'race-condition',
  'string-identity',
  'integer-cache',
  'mutable-key',
] as const;

/**
 * A Debug-mode item (J20): code with one hidden bug, the symptom the user would see, and JUnit
 * tests that fail on the buggy code and pass once it is fixed. Loaded from `files/buggy`,
 * `files/tests` and `files/solution` in the item's folder.
 */
export const DebugItemSchema = z.object({
  id: DebugItemIdSchema,
  title: nonEmpty('title'),
  level: LevelSchema,
  bug: z.enum(BUG_KINDS),
  topic: TopicIdSchema,
  /** What goes wrong, as the user would report it (an exception, wrong output, a hang). */
  symptom: nonEmpty('symptom'),
  /** The buggy code the board starts with. */
  files: SourceFilesSchema.refine((f) => f.length > 0, 'A debug item needs code'),
  /** JUnit tests: at least one fails on `files`, all pass on `solution`. */
  tests: SourceFilesSchema.refine((f) => f.length > 0, 'A debug item needs a fixing test'),
  hints: z.array(z.string().min(1)).min(1, 'A debug item needs at least one hint'),
  /** Why it broke and how the fix works (shown once the tests pass). */
  explanation: nonEmpty('explanation'),
  /** A fixed version (files replacing `files` by path). */
  solution: SourceFilesSchema.refine((f) => f.length > 0, 'A debug item needs a solution'),
  related: z.array(RegistryIdSchema),
});
export type DebugItem = z.infer<typeof DebugItemSchema>;

// ---------- Renderer ----------

export const RendererSchema = z.object({
  id: RendererIdSchema,
  /** Class names whose `renderHint` this renderer draws, e.g. 'java.util.HashMap'. */
  matches: z.array(FqnSchema).min(1, 'A renderer must match at least one class'),
  /** Name of the component in views/collections. */
  component: nonEmpty('component'),
  description: nonEmpty('description'),
});
export type Renderer = z.infer<typeof RendererSchema>;
