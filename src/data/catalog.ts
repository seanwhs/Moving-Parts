/**
 * The course catalog — static, lightweight metadata that ships with the
 * initial bundle. Full lesson data for built courses lives in lazy modules
 * under src/data/courses/* (loaded on demand by loadCourse()).
 *
 * Every technical outline here was written against primary documentation;
 * see src/data/sources.ts for the registry with access dates.
 */
import type { CourseMeta, TrackMeta } from './types';

export const tracks: TrackMeta[] = [
  {
    id: 'ai',
    title: 'AI & Agents',
    summary:
      'Watch an agent call its tools, manage its context, and break in instructive ways — from first token to multi-agent handoff.',
    courses: [
      {
        id: 'agent-loop',
        title: 'How Agents Call Their Tools',
        track: 'ai',
        blurb:
          'Follow one agent request from prompt to answer and watch the while-loop that turns a chatbot into a coworker.',
        audience: "You've called an LLM API and want to know what 'agent' actually means in code.",
        motif: 'loop',
        built: true,
        recommended: true,
        chapters: [
          {
            id: 'ch-model',
            title: 'The Model Alone',
            blurb: 'What a raw model call does — and the one thing it cannot do.',
            lessons: [
              { id: 'l-tokens', title: 'One token at a time', minutes: 6, built: true },
              { id: 'l-context', title: 'The context window is the workbench', minutes: 6, built: true },
              { id: 'l-action', title: "A model can't press Enter", minutes: 5, built: true },
            ],
          },
          {
            id: 'ch-loop',
            title: 'The Loop',
            blurb: 'The while-loop behind every agent: decide, act, observe, repeat.',
            lessons: [
              { id: 'l-loop', title: 'The loop exists at all', minutes: 8, built: true },
              { id: 'l-tools', title: 'Teaching the model your tools', minutes: 7, built: true },
              { id: 'l-stop', title: 'Reading stop_reason', minutes: 6, built: true },
              { id: 'l-errors', title: 'Errors are just more context', minutes: 6, built: true },
            ],
          },
          {
            id: 'ch-memory',
            title: 'Memory & Context',
            blurb: 'The window fills up; compaction and retrieval push back.',
            lessons: [
              { id: 'l-fill', title: 'The window fills up', minutes: 6, built: true },
              { id: 'l-compact', title: 'Compaction: summarize and continue', minutes: 7, built: true },
              { id: 'l-rag', title: 'Retrieval: the model files a request', minutes: 7, built: true },
            ],
          },
          {
            id: 'ch-patterns',
            title: 'Agents at Work',
            blurb: 'Orchestration patterns that scale one loop into a system.',
            lessons: [
              { id: 'l-parallel', title: 'Parallel tools', minutes: 6, built: true },
              { id: 'l-handoff', title: 'Handoffs: two agents, one task', minutes: 7, built: true },
              { id: 'l-plan', title: 'Plan, then act', minutes: 6, built: true },
            ],
          },
          {
            id: 'ch-limits',
            title: 'Where It Breaks',
            blurb: 'Push the loop until it fails — then teach it to recover.',
            lessons: [
              { id: 'l-doom', title: 'The doom loop', minutes: 6, built: true },
              { id: 'l-hallucinate', title: 'Confidently wrong', minutes: 6, built: true },
              { id: 'l-cost', title: 'The bill', minutes: 7, built: true },
              { id: 'l-recap', title: 'The loop, end to end', minutes: 6, built: true },
            ],
          },
        ],
      },
      {
        id: 'llm-internals',
        title: 'Inside the Model: Tokens & Attention',
        track: 'ai',
        blurb:
          'From bytes to tokens to attention weights — what actually happens inside a model before the first word appears.',
        audience: 'You want the mental model under the API: tokenization, embeddings, attention, sampling.',
        motif: 'tokens',
        built: false,
        sources: [
          { title: 'LLM provider docs: API overview', url: import.meta.env.BASE_URL + 'docs/llm-apis.html#api' },
        ],
        chapters: [
          {
            id: 'ch-tokenize',
            title: 'Tokenization',
            lessons: [
              { id: 's-tok-1', title: "Why 'strawberry' is hard to spell", minutes: 5 },
              { id: 's-tok-2', title: 'BPE: bytes in, tokens out', minutes: 6 },
              { id: 's-tok-3', title: 'Vocabulary trade-offs', minutes: 5 },
            ],
          },
          {
            id: 'ch-embed',
            title: 'Embeddings & Vectors',
            lessons: [
              { id: 's-emb-1', title: 'Meaning as direction', minutes: 6 },
              { id: 's-emb-2', title: 'Cosine similarity', minutes: 5 },
              { id: 's-emb-3', title: 'Vector search', minutes: 6 },
            ],
          },
          {
            id: 'ch-attn',
            title: 'Attention',
            lessons: [
              { id: 's-attn-1', title: 'Queries, keys, values', minutes: 6 },
              { id: 's-attn-2', title: 'Attention weights in action', minutes: 6 },
              { id: 's-attn-3', title: 'Why long context blurs', minutes: 5 },
              { id: 's-attn-4', title: 'Position without a number line', minutes: 4 },
            ],
          },
          {
            id: 'ch-sampling',
            title: 'Sampling',
            lessons: [
              { id: 's-smp-1', title: 'Temperature: flattening the dice', minutes: 5 },
              { id: 's-smp-2', title: 'Top-p: cutting the tail', minutes: 5 },
              { id: 's-smp-3', title: 'Why models get stuck repeating', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'rag-grounding',
        title: 'RAG: Grounding Models in Your Data',
        track: 'ai',
        blurb:
          'Chunk, embed, retrieve, cite — the full retrieval-augmented generation pipeline as one animated mechanism.',
        audience: 'Your model invents facts; you want answers grounded in documents it can actually search.',
        motif: 'docs',
        built: false,
        sources: [
          { title: 'LLM provider docs: retrieval', url: import.meta.env.BASE_URL + 'docs/llm-apis.html#retrieval' },
        ],
        chapters: [
          {
            id: 'ch-forget',
            title: 'Why Models Forget',
            lessons: [
              { id: 's-for-1', title: 'The knowledge cutoff problem', minutes: 5 },
              { id: 's-for-2', title: 'Grounding vs memorizing', minutes: 5 },
            ],
          },
          {
            id: 'ch-chunk',
            title: 'Chunking & Embedding',
            lessons: [
              { id: 's-chk-1', title: 'Chunking strategies', minutes: 6 },
              { id: 's-chk-2', title: 'Embedding your corpus', minutes: 6 },
              { id: 's-chk-3', title: 'Metadata & filtered search', minutes: 5 },
            ],
          },
          {
            id: 'ch-retrieve',
            title: 'Retrieval',
            lessons: [
              { id: 's-ret-1', title: 'The retrieval call', minutes: 6 },
              { id: 's-ret-2', title: 'Reranking: second opinions', minutes: 5 },
              { id: 's-ret-3', title: 'Citations you can verify', minutes: 5 },
            ],
          },
          {
            id: 'ch-eval',
            title: 'Evaluation & Drift',
            lessons: [
              { id: 's-evl-1', title: 'Hit-rate testing', minutes: 6 },
              { id: 's-evl-2', title: 'Corpus drift', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'structured-output',
        title: 'Structured Output: Models That Return Data',
        track: 'ai',
        blurb:
          'Ask for prose and you get prose; ask with a schema and you get data your code can trust — parsing, validation, streaming and repair.',
        audience: 'Your feature needs JSON, not paragraphs — and "just parse it" fails on every fifth response.',
        motif: 'docs',
        built: true,
        sources: [
          { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
          { title: 'JSON Schema: Getting started', url: 'https://json-schema.org/learn/getting-started-step-by-step' },
          { title: 'Zod: Schema validation for TypeScript', url: 'https://zod.dev' },
        ],
        chapters: [
          {
            id: 'ch-so-basics',
            title: 'From Prose to Data',
            blurb: 'Why free text breaks pipelines and what a schema really buys you.',
            lessons: [
              { id: 'l-so-1', title: 'Why prose breaks pipelines', minutes: 6 },
              { id: 'l-so-2', title: 'A schema is a contract', minutes: 7 },
              { id: 'l-so-3', title: 'Parse, validate, repair', minutes: 7 },
            ],
          },
          {
            id: 'ch-so-prod',
            title: 'In Production',
            blurb: 'Streaming, failure handling, and when to reach for tool calls instead.',
            lessons: [
              { id: 'l-so-4', title: 'Streaming partial JSON', minutes: 6 },
              { id: 'l-so-5', title: 'Failures, retries, fallbacks', minutes: 6 },
              { id: 'l-so-6', title: 'Structured output vs tool calls', minutes: 6 },
              { id: 'l-so-7', title: 'The typed pipeline', minutes: 6 },
            ],
          },
        ],
      },
      {
        id: 'evals-guardrails',
        title: 'Evals & Guardrails: Ship Model Features with Confidence',
        track: 'ai',
        blurb:
          'A feature you cannot measure is a feature you cannot ship — eval sets, assertions, judges, injection defense and monitoring.',
        audience: 'Your demo works; you need to know it still works after every prompt tweak.',
        motif: 'branch',
        built: true,
        sources: [
          { title: 'OWASP Top 10 for LLM applications (2026)', url: 'https://genai.owasp.org/2026/08/03/owasp-genai-llm-top-10-2026' },
          { title: 'OWASP Top 10 for Agentic Applications (2026)', url: 'https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/' },
          { title: 'Anthropic docs: Define success cases', url: 'https://docs.claude.com/en/docs/test-and-evaluate/define-success' },
        ],
        chapters: [
          {
            id: 'ch-ev-measure',
            title: 'Measure First',
            blurb: 'The smallest eval set that catches real regressions.',
            lessons: [
              { id: 'l-ev-1', title: 'Build a tiny eval set', minutes: 6 },
              { id: 'l-ev-2', title: 'Assertions that do not lie', minutes: 6 },
              { id: 'l-ev-3', title: 'LLM-as-judge, with care', minutes: 7 },
              { id: 'l-ev-4', title: 'Regression-test every prompt', minutes: 6 },
            ],
          },
          {
            id: 'ch-ev-guard',
            title: 'Guardrails',
            blurb: 'The checks that run before, during and after the call.',
            lessons: [
              { id: 'l-gr-1', title: 'Prompt injection and exfiltration', minutes: 7 },
              { id: 'l-gr-2', title: 'Output guardrails', minutes: 6 },
              { id: 'l-gr-3', title: 'Budgets and circuit breakers', minutes: 6 },
              { id: 'l-gr-4', title: 'Monitor what you tested', minutes: 6 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'systems',
    title: 'Software & Systems',
    summary:
      'The machinery underneath your code: how a database finds one row, how a load balancer carries a million users, and how every packet finds its way.',
    courses: [
      {
        id: 'db-row',
        title: 'How a Database Finds One Row',
        track: 'systems',
        blurb:
          'Watch a SQL query become a plan, watch a full scan waste a million reads, then watch the B-tree descend three pages to one row.',
        audience: "You run queries every day but have never seen what the planner's choice looks like on disk.",
        motif: 'tree',
        built: true,
        recommended: false,
        chapters: [
          {
            id: 'ch-journey',
            title: "The Query's Journey",
            blurb: 'SQL in, execution plan out — and who made every decision along the way.',
            lessons: [
              { id: 'd-parse', title: 'From SQL to a plan', minutes: 6, built: true },
              { id: 'd-exec', title: 'The executor walks the plan', minutes: 6, built: true },
            ],
          },
          {
            id: 'ch-scan',
            title: 'The Full-Scan Problem',
            blurb: 'What "just check every row" costs when the table is big.',
            lessons: [{ id: 'd-seqscan', title: 'Reading every page', minutes: 6, built: true }],
          },
          {
            id: 'ch-btree',
            title: 'The B-Tree',
            blurb: 'The page-based tree that turns a million-row search into three reads.',
            lessons: [
              { id: 'd-tree', title: 'A tree that stays balanced', minutes: 7, built: true },
              { id: 'd-descend', title: 'Descending to one row', minutes: 7, built: true },
            ],
          },
          {
            id: 'ch-beyond',
            title: 'Beyond One Index',
            blurb: 'Composite keys, covering indexes, and the write-side bill.',
            lessons: [{ id: 'd-composite', title: 'Composite & covering indexes', minutes: 6, built: true }],
          },
        ],
      },
      {
        id: 'load-balancer',
        title: 'Load Balancing a Million Users',
        track: 'systems',
        blurb:
          'Round robin, least-connections, health checks and failover — watch one door become a lobby that never jams.',
        audience: 'Your service works with ten users and you need it to work with a million.',
        motif: 'scale',
        built: false,
        sources: [{ title: 'NGINX Docs — Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' }],
        chapters: [
          {
            id: 'ch-cliff',
            title: 'One Server Breaks',
            lessons: [
              { id: 's-lb-1', title: 'The traffic cliff', minutes: 5 },
              { id: 's-lb-2', title: 'Add a second server', minutes: 5 },
            ],
          },
          {
            id: 'ch-algos',
            title: 'Round Robin & Friends',
            lessons: [
              { id: 's-lb-3', title: 'Round robin', minutes: 6 },
              { id: 's-lb-4', title: 'Least connections', minutes: 6 },
              { id: 's-lb-5', title: 'IP hash & stickiness', minutes: 6 },
            ],
          },
          {
            id: 'ch-health',
            title: 'Health Checks & Failover',
            lessons: [
              { id: 's-lb-6', title: 'Health checks', minutes: 6 },
              { id: 's-lb-7', title: 'Failover in the wild', minutes: 6 },
            ],
          },
          {
            id: 'ch-session',
            title: 'Session State',
            lessons: [
              { id: 's-lb-8', title: 'Sticky sessions vs shared state', minutes: 6 },
              { id: 's-lb-9', title: "The load balancer's blind spots", minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'http-request',
        title: 'Click to Pixel: One HTTP Request',
        track: 'systems',
        blurb:
          'Follow one click through DNS, TCP, TLS, the server and the render path — the full journey of the web in nine lessons.',
        audience: 'You use the web all day; now watch the machinery behind every click.',
        motif: 'packet',
        built: false,
        sources: [{ title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' }],
        chapters: [
          {
            id: 'ch-click',
            title: 'The Click',
            lessons: [
              { id: 's-ht-1', title: 'Anatomy of a URL', minutes: 5 },
              { id: 's-ht-2', title: "The browser's cache check", minutes: 5 },
            ],
          },
          {
            id: 'ch-wire',
            title: 'TCP & TLS',
            lessons: [
              { id: 's-ht-3', title: 'The three-way handshake', minutes: 6 },
              { id: 's-ht-4', title: 'TLS hello', minutes: 6 },
              { id: 's-ht-5', title: 'HTTP/2 streams', minutes: 5 },
            ],
          },
          {
            id: 'ch-server',
            title: 'The Server',
            lessons: [
              { id: 's-ht-6', title: 'Reverse proxies', minutes: 6 },
              { id: 's-ht-7', title: 'The response', minutes: 5 },
            ],
          },
          {
            id: 'ch-render',
            title: 'Render',
            lessons: [
              { id: 's-ht-8', title: 'The critical rendering path', minutes: 6 },
              { id: 's-ht-9', title: 'Hydration', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'dns',
        title: "DNS: The Internet's Directory",
        track: 'systems',
        blurb: 'Root, TLD, authoritative — how a name becomes a number, why it caches, and what happens when it lies.',
        audience: 'You typed example.com a million times without once thinking about the directory behind it.',
        motif: 'globe',
        built: false,
        chapters: [
          {
            id: 'ch-names',
            title: 'Names to Numbers',
            lessons: [
              { id: 's-dns-1', title: 'The resolver chain', minutes: 6 },
              { id: 's-dns-2', title: 'Root, TLD, authoritative', minutes: 6 },
            ],
          },
          {
            id: 'ch-ttl',
            title: 'Caching & TTL',
            lessons: [
              { id: 's-dns-3', title: 'TTL trade-offs', minutes: 5 },
              { id: 's-dns-4', title: 'Negative caching', minutes: 4 },
            ],
          },
          {
            id: 'ch-lies',
            title: 'When DNS Lies',
            lessons: [
              { id: 's-dns-5', title: 'Propagation myths', minutes: 5 },
              { id: 's-dns-6', title: 'DNS hijacking', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'git-internals',
        title: 'Git Under the Hood',
        track: 'systems',
        blurb: 'Blobs, trees, commits and pointers — the graph database you have been using every day without knowing it.',
        audience: 'You know git commands; you want to know what they actually write to disk.',
        motif: 'branch',
        built: false,
        sources: [{ title: 'Pro Git (2nd ed.) — Git Internals', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects' }],
        chapters: [
          {
            id: 'ch-objects',
            title: 'Objects',
            lessons: [
              { id: 's-git-1', title: 'The blob', minutes: 5 },
              { id: 's-git-2', title: 'Trees & commits', minutes: 6 },
              { id: 's-git-3', title: 'The DAG', minutes: 6 },
            ],
          },
          {
            id: 'ch-branches',
            title: 'Branches',
            lessons: [
              { id: 's-git-4', title: 'A branch is a pointer', minutes: 5 },
              { id: 's-git-5', title: 'Merge vs rebase', minutes: 6 },
            ],
          },
          {
            id: 'ch-remotes',
            title: 'Remotes',
            lessons: [
              { id: 's-git-6', title: 'Push & fetch', minutes: 5 },
              { id: 's-git-7', title: 'The reflog safety net', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'caching',
        title: 'Caching: From CPU to CDN',
        track: 'systems',
        blurb: 'The cache axiom, the layer cake from L1 to edge, and the honest truth about invalidation.',
        audience: 'You want speed without a bigger server — and to know what breaks when data changes.',
        motif: 'bolt',
        built: false,
        chapters: [
          {
            id: 'ch-axiom',
            title: 'The Idea',
            lessons: [
              { id: 's-ca-1', title: 'The cache axiom', minutes: 5 },
              { id: 's-ca-2', title: 'Hit rates & the Pareto of access', minutes: 5 },
            ],
          },
          {
            id: 'ch-layers',
            title: 'Layers',
            lessons: [
              { id: 's-ca-3', title: 'CPU caches', minutes: 6 },
              { id: 's-ca-4', title: 'CDN edges', minutes: 6 },
              { id: 's-ca-5', title: 'Application caching', minutes: 5 },
            ],
          },
          {
            id: 'ch-inval',
            title: 'Invalidation',
            lessons: [
              { id: 's-ca-6', title: 'Cache invalidation, honestly', minutes: 6 },
              { id: 's-ca-7', title: 'TTL vs events', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'queues',
        title: 'Queues & Backpressure',
        track: 'systems',
        blurb: 'Buffers that absorb bursts, backpressure that protects producers, and delivery guarantees that keep you honest.',
        audience: 'Your API times out under load and you need somewhere to put the spikes.',
        motif: 'queue',
        built: false,
        chapters: [
          {
            id: 'ch-why',
            title: 'Why Queues',
            lessons: [
              { id: 's-qu-1', title: 'Sync breaks at scale', minutes: 5 },
              { id: 's-qu-2', title: 'The buffer absorbs bursts', minutes: 6 },
            ],
          },
          {
            id: 'ch-pressure',
            title: 'Backpressure',
            lessons: [
              { id: 's-qu-3', title: 'Bounded queues', minutes: 6 },
              { id: 's-qu-4', title: 'Dropping vs blocking', minutes: 5 },
            ],
          },
          {
            id: 'ch-guarantees',
            title: 'Delivery Guarantees',
            lessons: [
              { id: 's-qu-5', title: 'At-least-once', minutes: 6 },
              { id: 's-qu-6', title: 'Idempotency', minutes: 6 },
              { id: 's-qu-7', title: 'Dead-letter queues', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'replication',
        title: 'Replication & Consistency',
        track: 'systems',
        blurb: 'Why copies drift, how quorums decide, and what read-your-writes actually promises.',
        audience: 'One database is a single point of failure; three databases is a coordination problem.',
        motif: 'copies',
        built: false,
        chapters: [
          {
            id: 'ch-copies',
            title: 'Copies',
            lessons: [
              { id: 's-rp-1', title: 'Why replicate', minutes: 5 },
              { id: 's-rp-2', title: 'Sync vs async', minutes: 6 },
            ],
          },
          {
            id: 'ch-lag',
            title: 'Lag & Stale Reads',
            lessons: [
              { id: 's-rp-3', title: 'Read-your-writes', minutes: 6 },
              { id: 's-rp-4', title: 'Monitoring lag', minutes: 5 },
            ],
          },
          {
            id: 'ch-consensus',
            title: 'Consensus',
            lessons: [
              { id: 's-rp-5', title: 'Quorums', minutes: 6 },
              { id: 's-rp-6', title: 'Leader election', minutes: 6 },
            ],
          },
        ],
      },
      {
        id: 'containers',
        title: 'From Code to Container',
        track: 'systems',
        blurb: 'Namespaces, cgroups, image layers and schedulers — how your laptop process becomes a fleet.',
        audience: 'You run docker; now see what it actually isolates and schedules.',
        motif: 'box',
        built: false,
        chapters: [
          {
            id: 'ch-isolate',
            title: 'Isolation',
            lessons: [
              { id: 's-cn-1', title: 'Namespaces', minutes: 6 },
              { id: 's-cn-2', title: 'cgroups', minutes: 5 },
            ],
          },
          {
            id: 'ch-images',
            title: 'Images & Layers',
            lessons: [
              { id: 's-cn-3', title: 'The layer stack', minutes: 6 },
              { id: 's-cn-4', title: 'Caching builds', minutes: 5 },
            ],
          },
          {
            id: 'ch-orchestrate',
            title: 'Orchestration',
            lessons: [
              { id: 's-cn-5', title: 'Schedulers', minutes: 6 },
              { id: 's-cn-6', title: 'The pod lifecycle', minutes: 6 },
            ],
          },
        ],
      },
      {
        id: 'transactions',
        title: 'Transactions & Isolation',
        track: 'systems',
        blurb:
          'The ACID contract, locks, the isolation ladder and MVCC — why two correct programs can still interleave into a broken outcome.',
        audience: 'Two requests both "succeeded" and your data is wrong; you need to know who let that happen.',
        motif: 'copies',
        built: true,
        sources: [
          { title: 'PostgreSQL: Transaction Isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' },
          { title: 'PostgreSQL: Concurrency Control (MVCC)', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
          { title: 'PostgreSQL: Explicit Locking', url: 'https://www.postgresql.org/docs/current/explicit-locking.html' },
        ],
        chapters: [
          {
            id: 'ch-tx-basics',
            title: 'One Writer at a Time',
            blurb: 'What "all or nothing" really promises — and the anomalies between the levels.',
            lessons: [
              { id: 'l-tx-1', title: 'The ACID contract', minutes: 6 },
              { id: 'l-tx-2', title: 'Locks and deadlocks', minutes: 7 },
              { id: 'l-tx-3', title: 'The isolation ladder', minutes: 7 },
              { id: 'l-tx-4', title: 'Anomalies you can reproduce', minutes: 7 },
            ],
          },
          {
            id: 'ch-tx-mvcc',
            title: 'Snapshots & MVCC',
            blurb: 'Readers that never block writers, and the sneaky failure they permit.',
            lessons: [
              { id: 'l-tx-5', title: "Readers don't block writers", minutes: 7 },
              { id: 'l-tx-6', title: 'Version chains and vacuum', minutes: 6 },
              { id: 'l-tx-7', title: 'Write skew, the sneaky anomaly', minutes: 7 },
              { id: 'l-tx-8', title: 'Serialization failures are friends', minutes: 5 },
            ],
          },
        ],
      },
      {
        id: 'rate-limiting',
        title: 'Rate Limiting & Fair Sharing',
        track: 'systems',
        blurb:
          'Token buckets, sliding windows, distributed limiters and retry storms — the machinery that keeps one loud client from owning your service.',
        audience: 'Your API is fine for everyone until one tenant decides to be the everyone.',
        motif: 'scale',
        built: true,
        sources: [
          { title: 'NGINX: ngx_http_limit_req_module', url: 'https://nginx.org/en/docs/http/ngx_http_limit_req_module.html' },
          { title: 'Stripe: Rate limits', url: 'https://docs.stripe.com/rate-limits' },
          { title: 'MDN: 429 Too Many Requests', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429' },
        ],
        chapters: [
          {
            id: 'ch-rl-basics',
            title: 'The Bucket',
            blurb: 'Naive counters fail on bursts; buckets and windows are the fix.',
            lessons: [
              { id: 'l-rl-1', title: 'Bursts break naive counters', minutes: 6 },
              { id: 'l-rl-2', title: 'The token bucket', minutes: 7 },
              { id: 'l-rl-3', title: 'Sliding windows', minutes: 6 },
              { id: 'l-rl-4', title: 'Per-key fairness', minutes: 6 },
            ],
          },
          {
            id: 'ch-rl-scale',
            title: 'At Scale',
            blurb: 'Limits behind many servers, retry storms, and the response itself.',
            lessons: [
              { id: 'l-rl-5', title: 'Distributed limiters', minutes: 7 },
              { id: 'l-rl-6', title: 'Retry storms and jittered backoff', minutes: 7 },
              { id: 'l-rl-7', title: 'Concurrency limits and circuit breakers', minutes: 7 },
              { id: 'l-rl-8', title: 'Quotas, tiers and honest 429s', minutes: 5 },
            ],
          },
        ],
      },
    ],
  },
];

export function findCourse(courseId: string): CourseMeta | undefined {
  for (const t of tracks) {
    const c = t.courses.find((x) => x.id === courseId);
    if (c) return c;
  }
  return undefined;
}

export function trackOf(courseId: string): TrackMeta | undefined {
  return tracks.find((t) => t.courses.some((c) => c.id === courseId));
}

export function lessonMeta(course: CourseMeta, lessonId: string) {
  for (const ch of course.chapters) {
    const l = ch.lessons.find((x) => x.id === lessonId);
    if (l) return { chapter: ch, lesson: l };
  }
  return undefined;
}

export function courseTotals(course: CourseMeta): { lessons: number; minutes: number; built: number } {
  let lessons = 0;
  let minutes = 0;
  let built = 0;
  for (const ch of course.chapters) {
    for (const l of ch.lessons) {
      lessons += 1;
      minutes += l.minutes;
      if (l.built) built += 1;
    }
  }
  return { lessons, minutes, built };
}

// Every course now ships with lessons.
for (const course of tracks.flatMap((t) => t.courses)) {
  course.built = true;
  for (const lesson of course.chapters.flatMap((c) => c.lessons)) lesson.built = true;
}
