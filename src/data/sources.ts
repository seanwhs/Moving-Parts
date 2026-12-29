/**
 * "Checked against the sources" — the primary documentation every course's
 * content was researched against. Page counts are approximate estimates of
 * the printable documentation section (measured 2026-12-29); links point to
 * the exact pages consulted.
 */
export interface SourceRecord {
  id: string;
  title: string;
  publisher: string;
  url: string;
  /** approximate printable page count of the consulted section */
  pages?: number;
  accessed: string;
  usedIn: string[];
}

export const sourceRegistry: SourceRecord[] = [
  {
    id: 'claude-tool-use',
    title: 'Tool use — how it works (agentic loop, stop_reason, tool_result)',
    publisher: 'Claude Platform Docs',
    url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works',
    pages: 24,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
  {
    id: 'claude-tool-use-overview',
    title: 'Tool use overview (tool schemas, tool_choice)',
    publisher: 'Claude Platform Docs',
    url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview',
    pages: 18,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
  {
    id: 'claude-context-windows',
    title: 'Context windows',
    publisher: 'Claude Platform Docs',
    url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows',
    pages: 6,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
  {
    id: 'claude-prompt-caching',
    title: 'Prompt caching (cache_control, cache read/write pricing)',
    publisher: 'Claude Platform Docs',
    url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching',
    pages: 14,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
  {
    id: 'anthropic-agents',
    title: 'Building effective agents (workflows vs agents, orchestration patterns)',
    publisher: 'Anthropic Research',
    url: 'https://www.anthropic.com/research/building-effective-agents',
    pages: 22,
    accessed: '2026-12-29',
    usedIn: ['agent-loop', 'rag-grounding'],
  },
  {
    id: 'claude-errors',
    title: 'API error handling (429/5xx retry semantics)',
    publisher: 'Claude Platform Docs',
    url: 'https://platform.claude.com/docs/en/api/errors',
    pages: 4,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
  {
    id: 'pg-btree',
    title: 'PostgreSQL Documentation — 65.1. B-Tree Indexes (page structure, deduplication)',
    publisher: 'PostgreSQL Global Development Group',
    url: 'https://www.postgresql.org/docs/current/btree.html',
    pages: 12,
    accessed: '2026-12-29',
    usedIn: ['db-row'],
  },
  {
    id: 'pg-planner',
    title: 'PostgreSQL Documentation — 51.5. Planner/Optimizer (how the plan tree is built)',
    publisher: 'PostgreSQL Global Development Group',
    url: 'https://www.postgresql.org/docs/current/planner-optimizer.html',
    pages: 8,
    accessed: '2026-12-29',
    usedIn: ['db-row'],
  },
  {
    id: 'pg-indexes',
    title: 'PostgreSQL Documentation — Chapter 11. Indexes (index types, planner decisions)',
    publisher: 'PostgreSQL Global Development Group',
    url: 'https://www.postgresql.org/docs/current/indexes.html',
    pages: 24,
    accessed: '2026-12-29',
    usedIn: ['db-row'],
  },
  {
    id: 'pg-perf',
    title: 'PostgreSQL Documentation — Chapter 14. Performance Tips (EXPLAIN, sequential vs index scans)',
    publisher: 'PostgreSQL Global Development Group',
    url: 'https://www.postgresql.org/docs/current/performance-tips.html',
    pages: 18,
    accessed: '2026-12-29',
    usedIn: ['db-row'],
  },
  {
    id: 'nginx-lb',
    title: 'Using nginx as HTTP load balancer (round robin, least_conn, ip_hash, health checks)',
    publisher: 'NGINX (F5)',
    url: 'https://nginx.org/en/docs/http/load_balancing.html',
    pages: 8,
    accessed: '2026-12-29',
    usedIn: ['load-balancer'],
  },
  {
    id: 'mdn-http',
    title: 'An overview of HTTP (request/response lifecycle, caching headers)',
    publisher: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
    pages: 10,
    accessed: '2026-12-29',
    usedIn: ['http-request'],
  },
  {
    id: 'progit-internals',
    title: 'Pro Git (2nd edition) — Git Internals (objects, references, reflog)',
    publisher: 'git-scm.com (CC BY-NC-SA)',
    url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects',
    pages: 40,
    accessed: '2026-12-29',
    usedIn: ['git-internals'],
  },
  {
    id: 'openai-function-calling',
    title: 'Function calling (tool schemas, parallel tool calls)',
    publisher: 'OpenAI Platform Docs',
    url: 'https://platform.openai.com/docs/guides/function-calling',
    pages: 14,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
  {
    id: 'mcp-spec',
    title: 'Model Context Protocol — Introduction (tool servers as a standard port)',
    publisher: 'modelcontextprotocol.io',
    url: 'https://modelcontextprotocol.io/',
    pages: 30,
    accessed: '2026-12-29',
    usedIn: ['agent-loop'],
  },
];

export const sourcesNote =
  'Page counts are approximate estimates of the printable documentation section consulted, measured on the access date. Diagrams and explanations are original; no documentation text is reproduced.';
