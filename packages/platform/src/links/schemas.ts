/**
 * Cross-app links (JAVALAB-SPEC "Connecting SysDraw and JavaLab"): a SysDraw node ↔ the JavaLab
 * code board that designs it, and the SeedInput SysDraw hands over. No app types leak across:
 * SysDraw only builds a SeedInput, JavaLab only reads one.
 */
import { z } from 'zod';

export const LinkSummarySchema = z.object({
  endpoints: z.array(z.string()),
  dependsOn: z.array(z.string()),
  patterns: z.array(z.string()),
  updatedAt: z.string(),
});

export const LinkSchema = z.object({
  id: z.string().min(1),
  from: z.object({ app: z.literal('sysdraw'), boardId: z.string(), nodeId: z.string() }),
  to: z.object({ app: z.literal('javalab'), boardId: z.string() }),
  createdAt: z.string(),
  summary: LinkSummarySchema.optional(),
});
export type Link = z.infer<typeof LinkSchema>;
export type LinkSummary = z.infer<typeof LinkSummarySchema>;

export const SEED_DEPENDENCY_KINDS = ['sql', 'nosql', 'cache', 'http', 'grpc', 'queue'] as const;

export const SeedInputSchema = z.object({
  serviceName: z.string().min(1),
  flows: z.array(z.object({ name: z.string(), op: z.enum(['read', 'write']) })),
  dependencies: z.array(
    z.object({
      name: z.string(),
      kind: z.enum(SEED_DEPENDENCY_KINDS),
      resilience: z
        .object({
          retries: z.number().int().nonnegative().optional(),
          timeoutMs: z.number().nonnegative().optional(),
          circuitBreaker: z.boolean().optional(),
        })
        .optional(),
    }),
  ),
  /** e.g. 'outbox', 'saga-orchestrator' */
  patterns: z.array(z.string()),
});
export type SeedInput = z.infer<typeof SeedInputSchema>;
