/** Traffic and conditions to simulate (DATA-MODEL.md → "Traffic & results"). */
import { z } from 'zod';
import { idSchema } from '../ids';
import {
  NonEmptyStringSchema,
  NonNegativeNumberSchema,
  PositiveIntSchema,
  PositiveNumberSchema,
  RatioSchema,
  RegionIdSchema,
} from './common';

export const FLOW_OPS = ['read', 'write'] as const;

export const FlowStepSchema = z.object({
  nodeId: idSchema('node'),
  op: z.enum(FLOW_OPS),
  cacheable: z.boolean().optional(),
});
export type FlowStep = z.infer<typeof FlowStepSchema>;

export const FlowSchema = z.object({
  id: idSchema('flow'),
  name: NonEmptyStringSchema,
  /** Fraction of total traffic, 0–1. Shares summing to 1 is a review rule, not a save-blocker. */
  share: RatioSchema,
  rpsPerUser: NonNegativeNumberSchema,
  path: z.array(FlowStepSchema),
});
export type Flow = z.infer<typeof FlowSchema>;

// ---------- Chaos events ----------
// DATA-MODEL.md names ChaosEvent without fields; this union covers the conditions listed in
// ENGINE.md / NETWORK-SECURITY.md. Adding a new `kind` is additive and needs no migration.

const chaosBase = {
  id: idSchema('event'),
  atSec: NonNegativeNumberSchema,
  /** Omit for "until the end of the run". */
  durationSec: PositiveNumberSchema.optional(),
};

export const ChaosEventSchema = z.discriminatedUnion('kind', [
  z.object({ ...chaosBase, kind: z.literal('nodeOutage'), nodeId: idSchema('node') }),
  /** An AZ, region, VPC… group goes down with everything inside it. */
  z.object({ ...chaosBase, kind: z.literal('groupOutage'), groupId: idSchema('group') }),
  z.object({ ...chaosBase, kind: z.literal('regionOutage'), regionId: RegionIdSchema }),
  z.object({
    ...chaosBase,
    kind: z.literal('trafficSpike'),
    multiplier: PositiveNumberSchema,
    regionId: RegionIdSchema.optional(),
  }),
  z.object({
    ...chaosBase,
    kind: z.literal('packetLoss'),
    lossRate: RatioSchema,
    edgeId: idSchema('edge').optional(),
  }),
  z.object({
    ...chaosBase,
    kind: z.literal('latencyInjection'),
    addedMs: PositiveNumberSchema,
    edgeId: idSchema('edge').optional(),
    nodeId: idSchema('node').optional(),
  }),
  z.object({
    ...chaosBase,
    kind: z.literal('networkPartition'),
    regionA: RegionIdSchema,
    regionB: RegionIdSchema,
  }),
  // S11 — failures over time.
  /** One key (a celebrity user, a viral post) carries `share` of the node's traffic. */
  z.object({
    ...chaosBase,
    kind: z.literal('hotKey'),
    nodeId: idSchema('node'),
    share: RatioSchema,
  }),
  /** The node itself works `factor`× slower (GC pauses, noisy neighbour, slow disk): capacity drops. */
  z.object({
    ...chaosBase,
    kind: z.literal('dependencySlow'),
    nodeId: idSchema('node'),
    factor: PositiveNumberSchema,
  }),
  /** Writes to the node fail; reads still work. */
  z.object({ ...chaosBase, kind: z.literal('diskFull'), nodeId: idSchema('node') }),
  /**
   * Instances restart cold (deploy, scale-from-zero): each request pays `addedMs` (default: the
   * component's `coldStartMs`, else 1 s), fading out over the event's duration (default 30 s).
   * No `nodeId` = every compute node.
   */
  z.object({
    ...chaosBase,
    kind: z.literal('coldStartBurst'),
    nodeId: idSchema('node').optional(),
    addedMs: PositiveNumberSchema.optional(),
  }),
  // S16 — attacks (NETWORK-SECURITY.md → Attack scenarios). Each is softened by the security
  // controls the design has (WAF, DDoS shield, rate limits, TLS, IAM); see the engine's attacks.ts.
  /** Flood of junk requests at the internet-facing entry points: `multiplier` × normal traffic. */
  z.object({
    ...chaosBase,
    kind: z.literal('ddosAttack'),
    multiplier: PositiveNumberSchema,
  }),
  /** Bots replay leaked passwords against the login path at `rps` attempts per second. */
  z.object({
    ...chaosBase,
    kind: z.literal('credentialStuffing'),
    rps: PositiveNumberSchema,
  }),
  /** An attacker on the path intercepts a connection (`edgeId`, or every plaintext edge). */
  z.object({ ...chaosBase, kind: z.literal('mitm'), edgeId: idSchema('edge').optional() }),
  /**
   * A compromised service uses an over-permissive role to bulk-read a data store (`nodeId`, or
   * every database / storage node).
   */
  z.object({
    ...chaosBase,
    kind: z.literal('dataExfiltration'),
    nodeId: idSchema('node').optional(),
  }),
  // M03 — distributed transactions.
  /**
   * Step `step` (1-based, in the saga's step order) of the saga node `nodeId` fails for a
   * business reason (payment declined): every saga that reaches it runs the compensations of
   * steps step−1..1 in reverse. Shown in the transaction timeline; no load change per tick.
   */
  z.object({
    ...chaosBase,
    kind: z.literal('sagaStepFailure'),
    nodeId: idSchema('node'),
    step: PositiveIntSchema,
  }),
]);
export type ChaosEvent = z.infer<typeof ChaosEventSchema>;
export type ChaosEventKind = ChaosEvent['kind'];
export const CHAOS_EVENT_KINDS = ChaosEventSchema.options.map(
  (o) => o.shape.kind.value,
) as readonly ChaosEventKind[];

export const ScenarioSchema = z.object({
  /** Concurrent users per user region. */
  usersByRegion: z.record(RegionIdSchema, NonNegativeNumberSchema),
  flows: z.array(FlowSchema),
  peakMultiplier: PositiveNumberSchema,
  diurnal: z.boolean(),
  payloadBytes: z.object({ req: NonNegativeNumberSchema, res: NonNegativeNumberSchema }),
  events: z.array(ChaosEventSchema),
  seed: z.number().int(),
  durationSec: PositiveNumberSchema,
});
export type Scenario = z.infer<typeof ScenarioSchema>;
