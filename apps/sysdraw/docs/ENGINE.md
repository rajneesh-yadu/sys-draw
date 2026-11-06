# SysDraw — Simulation engine

> Source: `docs/SPEC.MD` (Oct 31, 2026), installed in session S01. This file is the source of truth from now on; change it only through an architecture-change session.

## Simulation engine

The engine is an analytical flow model first (instant results, used while editing) with an optional discrete-event mode later (for chaos timelines and tail-latency realism). Both share the same inputs and `SimResult` output.

**Pipeline (one run)**

1. **Compile**: validate the graph, resolve each node's `ComponentDefinition`, expand replicas, attach region from the enclosing group.
2. **Generate load**: for each region and flow, arrival rate = users × rpsPerUser × share × peakMultiplier (× diurnal curve for that region's local time).
3. **Route**: walk each flow's path; split traffic by load-balancer algorithm, cache hit rate, shard key distribution, and geo routing (nearest healthy region).
4. **Per-node queueing**: compute utilisation and waiting time (M/M/c below); saturated nodes queue, reject or degrade per `saturationBehavior`.
5. **Per-edge network cost**: propagation + handshake RTTs + serialisation + protocol overhead (section 6).
6. **Compose latency** along each flow; parallel fan-out takes the max, sequential calls add; retries multiply load on downstream nodes.
7. **Apply chaos events**: remove failed nodes/regions, add packet loss, re-route, recompute.
8. **Cost**: instances × $/hr × 730 + storage + egress per provider price table.
9. **Evaluate**: run review rules, produce findings and bottleneck list.

**Formulas (each shown in the UI's "show formula" tooltip)**

Utilisation of a node with c instances, arrival rate λ and per-instance service rate μ:

```latex
\rho = \frac{\lambda}{c\,\mu}
```

Mean queueing wait (M/M/c, Erlang C), then response time:

```latex
W_q = \frac{C(c, \lambda/\mu)}{c\mu - \lambda}, \qquad T = W_q + \frac{1}{\mu}
```

Percentiles are approximated from the exponential tail of the response time; p99 ≈ T × ln(100) for a single M/M/1 stage, and per-stage percentiles are composed with a documented approximation (sum of means + root-sum-square of tail excess).

Network latency between two points distance d apart (light in fibre ≈ 200 km/ms, route factor ≈ 1.5):

```latex
RTT \approx 2 \cdot \frac{1.5\, d}{200\ \text{km/ms}} + \text{per-hop overhead}
```

Cache: effective downstream load = λ × (1 − hitRate); hitRate comes from a Zipf model of key popularity vs cache size and TTL.

Vertical scaling changes μ (via vCPU and `scaleCurve`); horizontal scaling changes c. A `single-writer` store (e.g. one SQL primary) does not gain write capacity from replicas, only read capacity.

**Geo model.** A built-in table of about 25 cloud regions with lat/long; region-to-region RTT is computed from great-circle distance and can be overridden with measured values. User regions (e.g. North America, Europe, India, SE Asia, LATAM, Africa, Oceania) route to the nearest healthy deployment, or via CDN/edge if present.

**Real-life conditions to model** (each a scenario toggle or chaos event): diurnal traffic per time zone, flash spikes (×10 for N seconds), hot keys / celebrity users, cold starts for serverless, connection-pool exhaustion, GC pauses, replication lag and stale reads, cross-region partitions, AZ and region outages, packet loss and its effect on TCP vs QUIC, DNS TTL failover delay, retry storms and thundering herd, rate-limit rejections, disk full, noisy neighbour.

**Determinism and speed.** Same graph + scenario + seed gives the same result. Analytical runs re-execute on every edit (debounced 300 ms) in the worker; target under 1 s for 300 nodes.

**Behaviors.** Component-specific logic lives in small behavior modules selected by `ComponentDefinition.behaviors`: `loadBalancer` (round-robin, least-conn, consistent hash), `cache` (Zipf hit rate, eviction, TTL), `queue` (partitions, consumer groups, lag = backlog / consume rate), `replicatedStore` (leader/follower, quorum R/W/N, replication lag), `shardedStore` (key distribution, hot shard), `cdn` (edge hit ratio, origin shield), `rateLimiter` (token bucket, sliding window), `serverless` (concurrency limit, cold start), `circuitBreaker`. New behaviors are added as files without touching the core loop.

**Microservice patterns (M02).** Added as behaviors and edge settings, no change to the core loop's stages.

| Component (id)                                            | Behavior                | What the simulation does                                                                                                                                                                                                                                                           |
| --------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Saga orchestrator (`microservices.saga-orchestrator`)     | `sagaOrchestrator`      | Calls its sync targets (or the explicit path steps after it) in order; with business failure rate p per step, mixes "all succeed" ((1 − p)^N) with "fail at k, then compensate k−1..1" — compensations call the same services again, so they add load and latency (`lib/saga.ts`). |
| Saga choreography (`microservices.saga-choreography`)     | `sagaChoreography`      | Same chain and compensations, but asynchronous: the caller waits only for the publish.                                                                                                                                                                                             |
| Transactional outbox relay (`microservices.outbox-relay`) | `outboxRelay`           | Callers never wait for it (`inbound` async). Polling: work per event = S + 5 ms ÷ batch; delay ≈ interval/2 + Wq + S. Log tailing: work = S.                                                                                                                                       |
| CQRS command side (`microservices.cqrs-command`)          | `cqrsCommand`           | Explains the split; flags queries that hit the write model.                                                                                                                                                                                                                        |
| CQRS read model (`database.read-model`)                   | `projection`            | Writes into it are async (`inbound` for writes); staleness ≈ batch/2 + Wq + S_w (+ backlog ÷ capacity when saturated).                                                                                                                                                             |
| Event store (`database.event-store`)                      | `eventStore`            | Reads replay events: S_r + replayed × 0.05 ms; snapshot every k ⇒ replayed = min(n, (k − 1)/2) + one snapshot read.                                                                                                                                                                |
| Service registry (`microservices.service-registry`)       | `discovery`             | Only cache misses reach it (`inbound` share = 1 − clientCacheHitRate); stale window = heartbeat × misses + client TTL.                                                                                                                                                             |
| Config server (`microservices.config-server`)             | `configServer`          | Same share model; change propagation = refresh interval (or push).                                                                                                                                                                                                                 |
| BFF (`microservices.bff`)                                 | `bff`                   | Fan-out calls run sequentially (latencies add); explains round trips saved and the parallel bound.                                                                                                                                                                                 |
| Strangler facade (`microservices.strangler-facade`)       | `strangler`             | Legacy target (label contains `legacyLabel`, else first edge) gets 1 − migratedShare; new services split the rest. Inferred flows only.                                                                                                                                            |
| Sidecar (`microservices.sidecar`)                         | `configPerf`, `sidecar` | Per-call proxy time; mTLS × 1.4, telemetry × 1.15.                                                                                                                                                                                                                                 |
| Dead-letter queue (`messaging.dead-letter-queue`)         | `deadLetter`            | Receives only `failedShare` of its caller's messages, async; depth = arrivals × D when nothing redrives.                                                                                                                                                                           |

New behavior hook `inbound(node, op, options) → { share?, async? }`: the callee decides what share of its callers' requests reach it and whether they wait (applied in inferred routing and on explicit paths). `RouteRestContext.model` lets a behavior find its own edges.

Edge settings: **bulkhead** (`bulkheadMaxConcurrent` = K) rejects an attempt that finds all K slots busy with P_B = ErlangB(K, attempts/s × T̄ ÷ 1000); rejected attempts fail fast and never reach the target (part of the fixed point). **Idempotency key** (`idempotencyKey`): without it, retried writes after a timeout are duplicates ≈ min(retried writes/s, timed-out write attempts/s), shown in the edge's explain. The evaluate loop now also waits for edge attempts to settle, so timeout-driven retry load reaches its fixed point (before M02 it could stop after the first pass).

Spring / Resilience4j names for each pattern are in the component docs (`howItWorks`) and the edge field help.

**Transaction and consistency timeline (M03).** `SimResult.transactions` (`engine/txn/transactions.ts`, built after the steady-state run from its mean times; deterministic) holds one timeline per business flow that runs a saga node, or, without a saga, per data store on the flow that feeds an outbox relay. Lanes = components; spans in ms from the transaction's start:

- Step i of a saga takes d_i = network(edge) + call(target), call(n) = Wq + S of n + Σ its sync calls (network + call(child)); an LB's targets are averaged, a cache's children × (1 − hit rate). Orchestrated: the orchestrator's Wq + S first ("state saved"), then the steps one after another. Choreographed: every step and every compensation waits for an event delivery = `deliveryDelayMs` + the channel's Wq + S. Step order = the explicit flow path after the saga node, else its (sync, for an orchestrator) edges in graph order.
- `runs[0]` = all steps succeed; `runs[k]` = step k fails: steps 1..k−1, the failed step k, then compensations k−1..1 in reverse, each ≈ d_i (one more call to the same service, as `lib/saga.ts`). `doneMs` = end of the last step / compensation; `settledMs` = end of all async work.
- Chaos event `sagaStepFailure { nodeId, step }` picks `selectedRun` (a step past the end fails the last step, with a note). It changes no load in the per-tick timeline: business failures are already in `stepFailureRate`.
- Outbox: a data store reached synchronously from a step (or the flow) with an edge to an outbox relay commits the row and the event together at the step's end; the relay publishes after (pollInterval/2 if polling) + Wq + S; a broker (`messaging` category) adds network + Wq + S; each consumer then handles it (network + call). A read model (`projection`) applies it after batch/2 + Wq + S_write, and a `stale-read` span runs from the commit to that apply.
- Duplicate delivery: the outbox is at-least-once, so each consumer gets a `duplicate` span one poll interval (log tailing: right) after it applied the event: "ignored" when the consumer edge has `idempotencyKey`, else "applied twice". Saga step edges with retries + timeout get a note on idempotency.
