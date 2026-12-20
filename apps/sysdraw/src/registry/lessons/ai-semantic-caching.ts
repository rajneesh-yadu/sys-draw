/** AI Learn-mode lesson: semantic caching, similarity thresholds, tenant scoping, and ROI math. */
import { defineLesson } from '../define';
import { design, STACK } from '../problems/kit';

const board = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .node('client', 'client.app', 'Support Users', [0, 1], { type: 'browser' })
  .node('api', 'compute.app-server', 'AI Support API', [1, 1], {
    type: 'medium',
    replicas: 3,
    group: 'use1',
  })
  .node('scache', 'ai.semantic-cache', 'Semantic Cache (Redis Vector)', [2, 0], {
    type: 'mem-large',
    group: 'use1',
    config: {
      similarityThreshold: 0.94,
      keyCount: 200_000,
      avgItemBytes: 8192,
      ttlSec: 3600,
      tenantScoped: true,
    },
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails', [2, 2], {
    type: 'managed',
    group: 'use1',
  })
  .node('gw', 'ai.llm-gateway', 'LLM Gateway', [3, 2], {
    type: 'medium',
    replicas: 2,
    group: 'use1',
  })
  .node('llm', 'ai.llm-api', 'Hosted LLM API', [4, 2], {
    type: 'managed',
    replicas: 2,
    group: 'use1',
  })
  .edge('client', 'api', STACK.sse)
  .edge('api', 'scache', STACK.redis)
  .edge('api', 'guard', STACK.internal)
  .edge('guard', 'gw', STACK.internal)
  .edge('gw', 'llm', STACK.sse)
  .build();

export default defineLesson({
  id: 'lesson.ai-semantic-caching',
  title: 'Semantic caching: similarity cutoffs, latency & token math',
  level: 2,
  tags: ['ai', 'semantic-cache', 'caching', 'cost', 'latency'],
  related: ['ai.semantic-cache', 'ai.llm-gateway', 'ai.llm-api', 'rule.ai-hot-path-no-cache-or-stream'],
  steps: [
    {
      title: 'Exact caching fails on natural language',
      body: 'Users ask the same question in dozens of ways ("reset MFA", "how do I reset my 2FA device?"). Exact string keys miss almost every time. A Semantic Cache embeds the query and searches recent vectors in memory, returning a cached LLM response when cosine similarity exceeds the threshold.',
      focusIds: ['node_api', 'node_scache'],
    },
    {
      title: 'The latency and token cost multiplier',
      body: 'On a 1,000 ms LLM call, even a 40% semantic hit rate at ~8 ms cuts average latency from 1,000 ms to ~603 ms and trims LLM token bills by 40% — while shielding your provider RPM quota during traffic bursts.',
      focusIds: ['edge_api-scache', 'node_llm'],
    },
    {
      title: 'Two non-negotiable safety rules',
      body: 'First, keep similarityThreshold strict (0.92–0.96) so "cancel card" never matches "activate card". Second, partition lookups by tenant_id + role ACLs and bypass the cache completely for personalized or transactional prompts.',
      focusIds: ['node_scache', 'node_guard'],
    },
  ],
  quiz: [
    {
      question: 'What goes wrong if you set a Semantic Cache similarityThreshold too low (e.g., 0.78)?',
      options: [
        'Vector RAM usage explodes immediately',
        'False cache hits return wrong answers for distinct intents (like "cancel order" matching "track order")',
        'SSE streaming stops working',
        'All cache entries expire in 1 second',
      ],
      answerIndex: 1,
      explanation:
        'Low cosine cutoffs conflate lexically similar but opposite intents; production caches typically start at 0.92–0.96.',
    },
    {
      question: 'Which prompt type should ALWAYS bypass a shared Semantic Cache?',
      options: [
        'Public product documentation FAQs',
        'General company holiday policies',
        'Personalized or live account queries ("What is my current credit balance?")',
        'Static onboarding checklists',
      ],
      answerIndex: 2,
      explanation:
        'User-specific or rapidly changing transactional answers must never be served from a shared semantic cache.',
    },
    {
      question: 'If LLM calls average 1,000 ms and a Semantic Cache answers 40% of requests in 10 ms, what happens to LLM API spend?',
      options: [
        'Spend stays identical because embeddings cost as much as frontier completions',
        'LLM generation spend drops by roughly 40% because hits never invoke the LLM',
        'Spend doubles due to Redis storage',
        'Latency increases because every hit calls both Redis and the LLM',
      ],
      answerIndex: 1,
      explanation:
        'Embedding a short query costs orders of magnitude less than generating hundreds of frontier output tokens.',
    },
  ],
  board,
  docs: {
    summary:
      'How embedding-based semantic caching cuts LLM latency and token cost, why similarity cutoffs matter, and how tenant scoping prevents cross-user leaks.',
  },
});
