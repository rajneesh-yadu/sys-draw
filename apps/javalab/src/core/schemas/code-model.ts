/**
 * CodeModel: the parsed structure of a board's code (DATA-MODEL.md "Parsed structure"). Derived by
 * model/ (J05) from the source files and never saved. The schema is used by tests and fixtures to
 * prove the parser's output is well-formed.
 */
import { z } from 'zod';
import { FqnSchema } from './source';

/** 1-based lines and columns (Monaco's convention); end is inclusive of the last character. */
export const RangeSchema = z
  .object({
    startLine: z.number().int().min(1),
    startColumn: z.number().int().min(1),
    endLine: z.number().int().min(1),
    endColumn: z.number().int().min(1),
  })
  .refine(
    (r) => r.endLine > r.startLine || (r.endLine === r.startLine && r.endColumn >= r.startColumn),
    { message: 'Range ends before it starts' },
  );
export type Range = z.infer<typeof RangeSchema>;

export const VISIBILITIES = ['public', 'protected', 'package', 'private'] as const;
export const VisibilitySchema = z.enum(VISIBILITIES);
export type Visibility = z.infer<typeof VisibilitySchema>;

export const DiagnosticSchema = z.object({
  file: z.string().min(1),
  range: RangeSchema,
  severity: z.enum(['error', 'warning', 'info']),
  message: z.string().min(1),
  /** Who reported it: the browser parser (J05) or the runner's compiler (J10). */
  source: z.enum(['parser', 'compiler']),
});
export type Diagnostic = z.infer<typeof DiagnosticSchema>;

export const TYPE_KINDS = ['class', 'abstract', 'interface', 'enum', 'record', 'sealed'] as const;

export const FieldModelSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  visibility: VisibilitySchema,
  static: z.boolean(),
  final: z.boolean(),
  /** Set (true) only for `volatile` fields (J14, unsafe-singleton). */
  volatile: z.boolean().optional(),
  range: RangeSchema,
});
export type FieldModel = z.infer<typeof FieldModelSchema>;

/**
 * Facts about a method or constructor body for the design-review rules (J14). Field names are the
 * declaring type's own fields (instance and static), as written.
 */
export const BodyModelSchema = z.object({
  /** Statements directly in the body block (0 = empty). */
  statements: z.number().int().min(0),
  /** Empty, `return;`, `return <literal/null>;` or a single `throw`: does nothing real. */
  trivial: z.boolean(),
  /** Throws `new UnsupportedOperationException(...)` somewhere. */
  throwsUnsupported: z.boolean(),
  /** The method is declared `synchronized`. */
  synchronized: z.boolean(),
  /** `synchronized (…) { }` blocks inside. */
  lockBlocks: z.number().int().min(0),
  /** Own fields read or written (`f`, `this.f`, `Owner.f`). */
  uses: z.array(z.string()),
  /** Own fields assigned (`=`, `+=`, `++`) or mutated through a collection call (`f.add(x)`). */
  writes: z.array(z.string()),
  /** Own fields returned as they are (`return f;`). */
  returnsFields: z.array(z.string()),
  /** Own fields assigned inside `if (f == null)` (lazy initialisation). */
  lazyInit: z.array(z.string()),
  switches: z.array(
    z.object({
      /** Selector text, e.g. `vehicle.getType()`. */
      selector: z.string(),
      /** Case constants as written (`CAR`, `VehicleType.CAR`, `"car"`); no `default`. */
      labels: z.array(z.string()),
      /** Types of `case Car c ->` patterns. */
      patterns: z.array(z.string()),
      range: RangeSchema,
    }),
  ),
  /** if / else-if chains of two or more type tests (`instanceof`, `x == K`, `x.equals(K)`). */
  typeTests: z.array(
    z.object({
      subject: z.string(),
      kind: z.enum(['instanceof', 'equals']),
      /** Tested types or constants, in order. */
      tests: z.array(z.string()),
      range: RangeSchema,
    }),
  ),
  catches: z.array(
    z.object({
      types: z.array(z.string()),
      /** No statements in the catch block. */
      empty: z.boolean(),
      /** The block contains a `throw`. */
      rethrows: z.boolean(),
      range: RangeSchema,
    }),
  ),
});
export type BodyModel = z.infer<typeof BodyModelSchema>;

export const MethodModelSchema = z.object({
  /** `<init>` is not used: constructors are methods named after the type with `returns: ''`. */
  name: z.string().min(1),
  params: z.array(z.object({ name: z.string().min(1), type: z.string().min(1) })),
  returns: z.string(),
  visibility: VisibilitySchema,
  static: z.boolean(),
  abstract: z.boolean(),
  override: z.boolean(),
  /** Called methods as `Type.method` (best effort, unresolved names kept as written). */
  calls: z.array(z.string()),
  /** Types created with `new` in this method. */
  instantiates: z.array(z.string()),
  /** Body facts (J14); absent for abstract and native methods. */
  body: BodyModelSchema.optional(),
  range: RangeSchema,
});
export type MethodModel = z.infer<typeof MethodModelSchema>;

export const TypeModelSchema = z.object({
  fqn: FqnSchema,
  name: z.string().min(1),
  /** '' for the default package. */
  pkg: z.string(),
  file: z.string().min(1),
  range: RangeSchema,
  kind: z.enum(TYPE_KINDS),
  modifiers: z.array(z.string()),
  typeParams: z.array(z.string()),
  annotations: z.array(z.string()),
  extends: z.string().optional(),
  implements: z.array(z.string()),
  permits: z.array(z.string()).optional(),
  fields: z.array(FieldModelSchema),
  methods: z.array(MethodModelSchema),
});
export type TypeModel = z.infer<typeof TypeModelSchema>;

export const RELATION_KINDS = [
  'inheritance',
  'realization',
  'composition',
  'aggregation',
  'association',
  'dependency',
] as const;
export const RelationKindSchema = z.enum(RELATION_KINDS);
export type RelationKind = z.infer<typeof RelationKindSchema>;

/** UML multiplicity: '1', '0..1', '0..*', '1..*', '*', '2..5'. */
const MULTIPLICITY = /^(\*|\d+|\d+\.\.(\d+|\*))$/;
const MultiplicitySchema = z.string().regex(MULTIPLICITY, 'must be like "1", "0..1" or "1..*"');

export const RelationSchema = z.object({
  /** FQNs of types in the same CodeModel. */
  from: FqnSchema,
  to: FqnSchema,
  kind: RelationKindSchema,
  /** Usually the field name for composition/aggregation/association. */
  label: z.string().optional(),
  multiplicity: z
    .object({ from: MultiplicitySchema.optional(), to: MultiplicitySchema.optional() })
    .optional(),
});
export type Relation = z.infer<typeof RelationSchema>;

export const CodeModelSchema = z
  .object({
    types: z.array(TypeModelSchema),
    relations: z.array(RelationSchema),
    diagnostics: z.array(DiagnosticSchema),
  })
  .superRefine((model, ctx) => {
    const fqns = new Set<string>();
    model.types.forEach((t, i) => {
      if (fqns.has(t.fqn)) {
        ctx.addIssue({
          code: 'custom',
          path: ['types', i, 'fqn'],
          message: `Duplicate type "${t.fqn}"`,
        });
      }
      fqns.add(t.fqn);
    });
    model.relations.forEach((r, i) => {
      for (const end of ['from', 'to'] as const) {
        if (!fqns.has(r[end])) {
          ctx.addIssue({
            code: 'custom',
            path: ['relations', i, end],
            message: `Relation ${end} "${r[end]}" is not a type in this model`,
          });
        }
      }
    });
  });
export type CodeModel = z.infer<typeof CodeModelSchema>;
