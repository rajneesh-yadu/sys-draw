import { z } from 'zod';
import { defineComponent } from '../../define';
import { managedPerRequest, scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.hitl-gate',
  name: 'Human-in-the-Loop Gate',
  category: 'ai',
  tags: ['ai', 'agent', 'hitl', 'approval', 'governance', 'compliance', 'managed'],
  icon: 'user-check',
  providerNames: {
    aws: 'Amazon A2I / Step Functions Callback',
    gcp: 'Cloud Workflows Approval Gate',
    azure: 'Azure Logic Apps Approval Gate',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'kafka-wire', 'amqp', 'tls13', 'tcp'] },
    { id: 'out', direction: 'out', protocols: ['http2', 'http1', 'kafka-wire', 'amqp', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      approvalTimeoutSec: z
        .number()
        .int()
        .min(60)
        .max(604_800)
        .describe('Auto-expire pending high-risk actions if no reviewer approves within this window'),
      riskTier: z
        .enum(['high-risk-writes', 'all-mutations', 'low-confidence-only'])
        .describe('Which agent actions pause for explicit human review before execution'),
      auditTrail: z
        .boolean()
        .describe('Record approver identity, exact proposed tool payload, diff, and rationale for compliance audits'),
    })
    .meta(
      scalingHelp(
        managedPerRequest(
          'approval workflow gate',
          'Paused runs stay checkpointed in storage and hold zero compute threads while waiting for human review.',
        ),
      ),
    ),
  defaults: {
    approvalTimeoutSec: 3600,
    riskTier: 'high-risk-writes',
    auditTrail: true,
  },
  instanceTypes: [{ id: 'managed', vCpu: 2, memGb: 4, netGbps: 10, costUsdPerHour: 0 }],
  perf: {
    serviceTimeMs: { read: 5, write: 12 },
    maxConcurrencyPerInstance: 1000,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Asynchronous approval interrupt gate that pauses high-risk agent actions (IAM role grants, refunds, production writes) until an authorized human reviewer approves or edits them.',
    howItWorks:
      'Never block an HTTP thread waiting for a human. When the Agent Orchestrator proposes a high-risk tool call, it checkpoints state, emits an approval ticket with a callback token to the HITL Gate, and returns a `PENDING_APPROVAL` status immediately. When an authorized reviewer approves or rejects in the review UI, the callback resumes the exact checkpointed graph with full audit metadata.',
    tradeoffs: [
      'Essential for BFSI/IAM compliance and preventing catastrophic autonomous mistakes, but adds human latency on gated flows — tune risk tiers carefully to avoid reviewer alert fatigue.',
      'Requires Separation of Duties (SoD) checks so the user who prompted the action cannot self-approve sensitive changes.',
    ],
    interviewTips: [
      'Emphasize async checkpoint + callback tokens: an agent waiting 4 hours for manager approval must consume 0 RAM and 0 open sockets.',
      'Bind each approval token to the exact hashed tool arguments and enforce Separation of Duties (approver != requester) so parameters cannot be tampered with post-approval.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Self-approval bypassing Separation of Duties (SoD)',
      'Replay of an old approval callback token after parameters changed',
    ],
    controls: [
      'Bind approval token cryptographically to exact tool name + hashed parameters + expiry',
      'Enforce RBAC + SoD (approver != requester) and write immutable compliance audit records',
    ],
  },
});
