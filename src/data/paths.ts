/**
 * Learning paths — curated, role-shaped journeys that chain lessons across
 * courses. A path is a story: each step earns the next one. Steps reference
 * catalog lesson ids; the page derives progress from the shared lesson store.
 */
import type { MotifId } from './types';

export interface PathStep {
  courseId: string;
  lessonId: string;
  /** why this stop earns its place on the journey */
  why: string;
}

export interface LearningPath {
  id: string;
  title: string;
  blurb: string;
  audience: string;
  motif: MotifId;
  steps: PathStep[];
}

export const paths: LearningPath[] = [
  {
    id: 'backend-onboarding',
    title: 'New on the backend team',
    blurb:
      'The request/response life cycle, the database beneath it, and the two mechanisms (transactions, queues) that keep it honest.',
    audience: "You just joined a backend team and the stack feels like magic you're now expected to maintain.",
    motif: 'packet',
    steps: [
      { courseId: 'http-request', lessonId: 's-ht-1', why: 'Start here: what actually travels when a user clicks.' },
      { courseId: 'http-request', lessonId: 's-ht-3', why: 'Why the first request is slow and every next one is not.' },
      { courseId: 'db-row', lessonId: 'd-parse', why: "Your API's most expensive line is usually SQL — see it from the planner's chair." },
      { courseId: 'db-row', lessonId: 'd-seqscan', why: "The full-scan mistake you'll debug in week two." },
      { courseId: 'db-row', lessonId: 'd-descend', why: 'The fix: a B-tree descent in three page reads.' },
      { courseId: 'transactions', lessonId: 'l-tx-1', why: 'Two requests, one row — why transactions exist at all.' },
      { courseId: 'transactions', lessonId: 'l-tx-3', why: 'The isolation ladder your ORM sets silently for you.' },
      { courseId: 'caching', lessonId: 's-ca-1', why: 'The first lever everyone reaches for, and its price.' },
      { courseId: 'queues', lessonId: 's-qu-2', why: "Work that shouldn't happen inside the request at all." },
    ],
  },
  {
    id: 'ai-feature',
    title: 'Ship an AI feature',
    blurb:
      'From "the demo works" to a feature that survives real users: the loop, the contract, the grounding, the evals, the guardrails.',
    audience: "You're adding an LLM-powered feature and it needs to hold up outside the demo.",
    motif: 'loop',
    steps: [
      { courseId: 'agent-loop', lessonId: 'l-action', why: "The model can't press Enter — your code acts." },
      { courseId: 'agent-loop', lessonId: 'l-loop', why: 'The while-loop that turns a chatbot into an agent.' },
      { courseId: 'agent-loop', lessonId: 'l-stop', why: 'Reading stop_reason: when to stop and why.' },
      { courseId: 'structured-output', lessonId: 'l-so-2', why: 'A schema is a contract — ask for data, not prose.' },
      { courseId: 'structured-output', lessonId: 'l-so-3', why: 'Parse, validate, repair: the handling that keeps it working.' },
      { courseId: 'rag-grounding', lessonId: 's-chk-1', why: 'Chunk your documents so retrieval can actually find them.' },
      { courseId: 'rag-grounding', lessonId: 's-ret-1', why: 'The retrieval call that grounds answers in your data.' },
      { courseId: 'evals-guardrails', lessonId: 'l-ev-1', why: 'Build a tiny eval set before your first prompt tweak.' },
      { courseId: 'evals-guardrails', lessonId: 'l-gr-1', why: "Prompt injection: the threat your demo didn't have." },
    ],
  },
  {
    id: 'oncall-sre',
    title: 'On-call survival kit',
    blurb:
      'The mechanisms behind the alerts: health checks, failover, retry storms, backpressure, dead letters, lag and pod churn.',
    audience: "The pager is yours now — learn the machinery you'll be diagnosing at 3am.",
    motif: 'scale',
    steps: [
      { courseId: 'load-balancer', lessonId: 's-lb-6', why: "Health checks: why a 'dead' server stops receiving traffic." },
      { courseId: 'load-balancer', lessonId: 's-lb-7', why: 'Failover in the wild: detection lag, retries, spare capacity.' },
      { courseId: 'rate-limiting', lessonId: 'l-rl-6', why: 'Retry storms: how your own retries become the outage.' },
      { courseId: 'rate-limiting', lessonId: 'l-rl-7', why: 'Concurrency limits and circuit breakers that stop cascades.' },
      { courseId: 'queues', lessonId: 's-qu-3', why: 'Bounded queues: push back instead of falling over.' },
      { courseId: 'queues', lessonId: 's-qu-7', why: 'Dead-letter queues: where poison messages go to wait.' },
      { courseId: 'replication', lessonId: 's-rp-3', why: 'Read-your-writes: the stale-read support ticket, explained.' },
      { courseId: 'replication', lessonId: 's-rp-4', why: 'Monitor replica lag before failover becomes a gamble.' },
      { courseId: 'containers', lessonId: 's-cn-6', why: "The pod lifecycle: why your service 'disappears' and returns." },
    ],
  },
  {
    id: 'systems-interview',
    title: 'Systems fundamentals, interview-ready',
    blurb:
      'DNS, TCP, TLS, B-trees, locks, quorums — the classic question list, taught as mechanisms instead of flashcards.',
    audience: "You can recite 'DNS is a phonebook' — now actually understand each layer.",
    motif: 'globe',
    steps: [
      { courseId: 'dns', lessonId: 's-dns-1', why: 'The resolver chain: names to numbers, end to end.' },
      { courseId: 'dns', lessonId: 's-dns-3', why: "TTL trade-offs: the real answer to 'how long until DNS updates?'" },
      { courseId: 'http-request', lessonId: 's-ht-3', why: 'The three-way handshake, and what it costs.' },
      { courseId: 'http-request', lessonId: 's-ht-4', why: 'The TLS hello: what the padlock actually proves.' },
      { courseId: 'db-row', lessonId: 'd-tree', why: 'Why B-trees stay balanced and lookups stay cheap.' },
      { courseId: 'transactions', lessonId: 'l-tx-2', why: 'Locks and deadlocks, before the whiteboard question.' },
      { courseId: 'caching', lessonId: 's-ca-2', why: 'Hit rates and the Pareto of access.' },
      { courseId: 'queues', lessonId: 's-qu-5', why: 'At-least-once delivery and the duplicates it implies.' },
      { courseId: 'replication', lessonId: 's-rp-5', why: 'Quorums: the R+W>N slide, made visible.' },
      { courseId: 'containers', lessonId: 's-cn-1', why: 'Namespaces: what a container really isolates.' },
    ],
  },
  {
    id: 'make-it-fast',
    title: 'Make it faster',
    blurb:
      'Latency is a budget: the browser cache, the app cache, the index, the queue, the bill — and where each one lies to you.',
    audience: "It works but it's slow — and you're not allowed to just add a bigger box.",
    motif: 'bolt',
    steps: [
      { courseId: 'http-request', lessonId: 's-ht-2', why: "The browser's cache check: the cheapest request is the one not sent." },
      { courseId: 'caching', lessonId: 's-ca-1', why: 'The cache axiom, at application level.' },
      { courseId: 'caching', lessonId: 's-ca-6', why: 'Invalidation, honestly: the hard part of every cache.' },
      { courseId: 'db-row', lessonId: 'd-composite', why: 'Composite and covering indexes: the query-shape fix.' },
      { courseId: 'agent-loop', lessonId: 'l-cost', why: 'LLM latency and bills: tokens resent over repeated turns.' },
      { courseId: 'load-balancer', lessonId: 's-lb-3', why: 'Round robin — and why your slowest server tells the truth.' },
      { courseId: 'queues', lessonId: 's-qu-1', why: 'Sync breaks at scale: stop waiting inline.' },
      { courseId: 'http-request', lessonId: 's-ht-8', why: 'The critical rendering path: bytes are not yet pixels.' },
    ],
  },
  {
    id: 'first-agent',
    title: 'Build your first agent',
    blurb:
      'One loop, two tools, a schema, a budget — the smallest agent you would actually trust with a task.',
    audience: "From zero to a small agent you'd actually trust with a task.",
    motif: 'loop',
    steps: [
      { courseId: 'agent-loop', lessonId: 'l-tokens', why: 'One token at a time: what the model actually sends back.' },
      { courseId: 'agent-loop', lessonId: 'l-loop', why: 'The loop exists at all — that is the whole idea.' },
      { courseId: 'agent-loop', lessonId: 'l-tools', why: 'Teaching the model your tools.' },
      { courseId: 'agent-loop', lessonId: 'l-errors', why: 'Errors are just more context; teach the model to recover.' },
      { courseId: 'structured-output', lessonId: 'l-so-6', why: 'Structured output vs tool calls: pick deliberately.' },
      { courseId: 'evals-guardrails', lessonId: 'l-ev-2', why: 'Assertions that do not lie.' },
      { courseId: 'evals-guardrails', lessonId: 'l-gr-3', why: 'Budgets and circuit breakers before it ships.' },
      { courseId: 'agent-loop', lessonId: 'l-doom', why: 'The doom loop: the failure mode you must catch in code.' },
    ],
  },
];

export function findPath(pathId: string): LearningPath | undefined {
  return paths.find((p) => p.id === pathId);
}
