/**
 * Chapter 3 — Memory & Context. The window fills up; compaction and
 * retrieval push back.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const FILL_TS = `// window.ts — watch the array grow unbounded
export async function runAgent(userMessage: string) {
  const messages = [{ role: "user", content: userMessage }];
  while (true) {
    const res = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1024,
      tools,
      messages,                      // grows every iteration
    });
    messages.push({ role: "assistant", content: res.content });
    if (res.stop_reason === "end_turn") return res.content;

    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      const result = await runTool(block.name, block.input);
      messages.push({ role: "user", content: toolResult(block.id, result) });
    }
  }
}
// nothing here ever removes anything — until the API rejects you
`;

const COMPACT_TS = `// compact.ts — summarize the old, keep the new
function compact(messages: Message[]): Message[] {
  const recent = messages.slice(-8);          // keep the live tail
  const old = messages.slice(0, -8);

  const summary = await client.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 700,
    messages: [
      { role: "user", content:
        "Summarize this conversation. Keep decisions, " +
        "constraints, and open questions. Drop pleasantries." },
      ...old,
    ],
  });

  return [
    { role: "user", content: summary.content[0].text },
    ...recent,
  ];                                           // smaller array, same work
}
`;

const RAG_TS = `// retrieve.ts — the model files a request
const searchSchema = {
  name: "search_docs",
  description: "Full-text search over the team handbook",
  input_schema: {
    type: "object",
    properties: { query: { type: "string" } },
    required: ["query"],
  },
};

// inside the loop, when stop_reason === "tool_use":
async function searchDocs({ query }: { query: string }) {
  const hits = await db.search("handbook", query, { limit: 5 });
  return hits.map((h) => h.text).join("\\n---\\n");  // chunks into context
}
`;

/* ── l-fill ────────────────────────────────────────────────────────────── */

const fu = node('user', 'user', 30, 185, 'You');
const fag = node('rect', 'agent', 145, 195, 'agent.ts');
const fmo = node('cloud', 'model', 380, 60, 'Claude', { sublabel: '200k window' });
const ftl = node('rect', 'tool', 590, 205, 'tools');
const fwin = node('list', 'window', 620, 55, 'context', { sublabel: 'fill level', h: 100 });
const feUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const feAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const feMA = edge('e-ma', 'model', 'agent', { label: 'response', curve: -0.16 });
const feAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const feTA = edge('e-ta', 'tool', 'agent', { label: 'result', curve: 0.3 });
const feWin = edge('e-win', 'model', 'window', { label: 'tokens', dashed: true });
const ez = zone('z-loop', 105, 25, 300, 340, 'THE AGENT LOOP');

const fillLesson: Lesson = {
  id: 'l-fill',
  title: 'The window fills up',
  minutes: 6,
  summary:
    'Every turn appends to the messages array and every call re-sends all of it. Context grows monotonically until the model starts forgetting the middle — or the API refuses the request.',
  code: [{ file: 'window.ts', lang: 'ts', source: FILL_TS }],
  sources: [
    { title: 'Claude Platform Docs — Context windows', url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows' },
  ],
  steps: [
    {
      id: 'lf-1',
      beat: 'problem',
      label: 'A long task, quietly growing',
      description:
        'The loop is working: nine turns, five tool calls. Nobody deleted anything, so every call ships the entire conversation again.',
      metrics: { turn: 9, toolCalls: 5, context: '2.1k tok', cost: '$0.014' },
      scene: withStates(
        scene(fu, badge(fag, 'agent', '9'), fmo, ftl, fwin, feUA, feAM, feMA, feAT, feTA, feWin, ez),
        { fag: 'active', fwin: 'accent' },
      ),
      codeRef: { file: 'window.ts', highlightLines: [5, 9, 10, 11] },
    },
    {
      id: 'lf-2',
      beat: 'technique',
      label: 'Growth is structural, not accidental',
      description:
        'Appends are the design: assistant replies, tool_results, retries. Nothing in the basic loop ever removes a message.',
      metrics: { turn: 16, toolCalls: 9, context: '4.6k tok', cost: '$0.031' },
      scene: withStates(
        scene(
          fu,
          badge(fag, 'agent', '16'),
          fmo,
          ftl,
          badge(fwin, 'window', '4.6k'),
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          feWin,
          ez,
          token('t-grow', '+append', { on: 'e-am', t: 0.5 }, { state: 'accent' }),
        ),
        { fwin: 'accent', 'e-am': 'active' },
      ),
      codeRef: { file: 'window.ts', highlightLines: [10, 11, 14, 15] },
    },
    {
      id: 'lf-3',
      beat: 'case',
      label: 'Cost curve, then the ceiling',
      description:
        'Input tokens are billed per call, so cost grows roughly with the square of the conversation. Past ~200k tokens the API simply rejects the request.',
      metrics: { turn: 40, toolCalls: 24, context: '187k tok', cost: '$1.94' },
      scene: withStates(
        scene(
          fu,
          badge(fag, 'agent', '40'),
          fmo,
          ftl,
          badge(fwin, 'window', '187k'),
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          feWin,
          ez,
          note('n1', 130, 300, 'The window is finite. The loop ignores that until it can’t.', {
            w: 215,
            state: 'error',
            title: 'Ceiling',
          }),
        ),
        { fwin: 'error', fmo: 'error', feWin: 'error' },
      ),
      codeRef: { file: 'window.ts', highlightLines: [6, 16, 17] },
    },
    {
      id: 'lf-4',
      beat: 'insight',
      label: 'Context is a budget you spend',
      description:
        'Think of the window as RAM: turns are allocations, and a long agent needs a garbage collector. That is what compaction and retrieval are.',
      metrics: { turn: 40, toolCalls: 24, context: '187k tok', cost: '$1.94' },
      scene: withStates(
        scene(
          fu,
          badge(fag, 'agent', '40'),
          fmo,
          ftl,
          badge(fwin, 'window', '187k'),
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          feWin,
          ez,
          note('n2', 440, 300, 'Window = RAM. Compaction = GC. Retrieval = paging from disk.', {
            w: 230,
            state: 'accent',
            title: 'The mental model',
          }),
        ),
        { fwin: 'accent' },
      ),
      codeRef: { file: 'window.ts', highlightLines: [1, 2] },
    },
    {
      id: 'lf-5',
      beat: 'case',
      label: 'Lost in the middle',
      description:
        'Even before the hard limit, recall degrades: with 150k tokens in play, the constraint you stated on turn 2 is technically present and practically invisible.',
      metrics: { turn: 40, toolCalls: 24, context: '187k tok', cost: '$1.94' },
      scene: withStates(
        scene(
          fu,
          badge(fag, 'agent', '40'),
          fmo,
          ftl,
          badge(fwin, 'window', '187k'),
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          feWin,
          ez,
          token('t-old', '“use EUR”', { at: 'window', state: 'error' }),
          note('n3', 130, 300, 'Turn-2 constraints drown in turn-30 noise. Retrieval fixes this.', {
            w: 215,
            state: 'error',
            title: 'Soft failure',
          }),
        ),
        { fwin: 'error' },
      ),
      codeRef: { file: 'window.ts', highlightLines: [10, 11] },
    },
    {
      id: 'lf-6',
      beat: 'recap',
      label: 'Take three things with you',
      description:
        'The window is finite; growth is the loop’s default; and the fixes are compaction (shrink history) and retrieval (fetch on demand). Two lessons each, next.',
      metrics: { turn: 40, toolCalls: 24, context: '187k tok', cost: '$1.94' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          fwin,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          feWin,
          ez,
          note('r1', 95, 300, 'Growth is the default.', { w: 180, title: '1 · Monotonic' }),
          note('r2', 290, 315, 'Cost rises with history.', { w: 180, title: '2 · The bill' }),
          note('r3', 485, 300, 'Compact + retrieve.', { w: 175, title: '3 · The fix' }),
        ),
        { fwin: 'accent' },
      ),
      codeRef: { file: 'window.ts', highlightLines: [1] },
    },
  ],
};

/* ── l-compact ─────────────────────────────────────────────────────────── */

const cu = node('user', 'user', 30, 185, 'You');
const cag = node('rect', 'agent', 145, 195, 'agent.ts', { sublabel: 'now with compaction' });
const cmo = node('cloud', 'model', 380, 60, 'Claude');
const cold = node('doc', 'old', 580, 40, 'old turns', { sublabel: 'to summarize' });
const csum = node('doc', 'sum', 580, 215, 'summary', { sublabel: 'the essence' });
const ceUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const ceAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const ceMA = edge('e-ma', 'model', 'agent', { label: 'response', curve: -0.16 });
const ceAO = edge('e-ao', 'agent', 'old', { label: 'slice(-8)' });
const ceOS = edge('e-os', 'old', 'sum', { label: 'summarize', curve: -0.2 });
const ceSA = edge('e-sa', 'sum', 'agent', { label: 'inject', curve: 0.3 });

const compactLesson: Lesson = {
  id: 'l-compact',
  title: 'Compaction: summarize and continue',
  minutes: 7,
  summary:
    'When the window pressure builds, fold the old conversation into a summary document, keep the recent turns verbatim, and continue with a much smaller array.',
  code: [{ file: 'compact.ts', lang: 'ts', source: COMPACT_TS }],
  sources: [
    { title: 'Claude Platform Docs — Context windows (context management)', url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows' },
    { title: 'Anthropic — Building effective agents', url: 'https://www.anthropic.com/research/building-effective-agents' },
  ],
  steps: [
    {
      id: 'lcp-1',
      beat: 'problem',
      label: 'The array is too big to send',
      description:
        'Fifty turns in, the request itself is the bottleneck: slow, expensive, and close to the limit. The loop needs to shed weight.',
      metrics: { turn: 50, toolCalls: 28, context: '196k tok', cost: '$2.4' },
      scene: withStates(
        scene(cu, badge(cag, 'agent', '50'), cmo, cold, csum, ceUA, ceAM, ceMA, ceAO, ceSA),
        { cag: 'error', ceAO: 'error' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [1, 2] },
    },
    {
      id: 'lcp-2',
      beat: 'technique',
      label: 'Split: keep the tail verbatim',
      description:
        'The last handful of turns stay exactly as they are — the live working set the model is actively reasoning about.',
      metrics: { turn: 50, toolCalls: 28, context: '196k tok', cost: '$2.4' },
      scene: withStates(
        scene(
          cu,
          badge(cag, 'agent', '50'),
          cmo,
          cold,
          csum,
          ceUA,
          ceAM,
          ceMA,
          ceAO,
          ceOS,
          ceSA,
          token('t-tail', 'recent ×8', { at: 'agent', state: 'accent' }),
        ),
        { cag: 'accent', ceAO: 'active' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [3, 4] },
    },
    {
      id: 'lcp-3',
      beat: 'technique',
      label: 'Summarize the head with the model itself',
      description:
        'A cheap model call compresses everything older into a paragraph: decisions, constraints, open threads. Structured loss — you choose what survives.',
      metrics: { turn: 50, toolCalls: 28, context: '196k tok', cost: '$2.4' },
      scene: withStates(
        scene(
          cu,
          badge(cag, 'agent', '50'),
          cmo,
          cold,
          csum,
          ceUA,
          ceAM,
          ceMA,
          ceAO,
          ceOS,
          ceSA,
          token('t-sum', 'summarize', { on: 'e-os', t: 0.5 }),
        ),
        { cold: 'active', 'e-os': 'active', csum: 'accent' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [6, 7, 8, 9, 10, 11, 12, 13, 14] },
    },
    {
      id: 'lcp-4',
      beat: 'technique',
      label: 'Rebuild the array, smaller',
      description:
        'The new array is [summary, …recent]. Context drops from 196k to a few thousand tokens — and the next call ships only that.',
      metrics: { turn: 51, toolCalls: 28, context: '3.2k tok', cost: '$0.02' },
      scene: withStates(
        scene(
          cu,
          badge(cag, 'agent', '51'),
          cmo,
          cold,
          csum,
          ceUA,
          ceAM,
          ceMA,
          ceAO,
          ceOS,
          ceSA,
          token('t-inj', 'inject', { on: 'e-sa', t: 0.5 }, { state: 'success' }),
        ),
        { csum: 'success', 'e-sa': 'active', cag: 'success' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [16, 17, 18, 19, 20] },
    },
    {
      id: 'lcp-5',
      beat: 'insight',
      label: 'You are the memory manager',
      description:
        'Compaction works because context is just data in your hands. The model never notices the amnesia if the summary keeps the load-bearing facts.',
      metrics: { turn: 51, toolCalls: 28, context: '3.2k tok', cost: '$0.02' },
      scene: withStates(
        scene(
          cu,
          cag,
          cmo,
          cold,
          csum,
          ceUA,
          ceAM,
          ceMA,
          ceAO,
          ceOS,
          ceSA,
          note('n1', 120, 305, 'Context is yours to rewrite. Design what survives.', {
            w: 215,
            state: 'accent',
            title: 'The insight',
          }),
        ),
        { csum: 'accent', cag: 'accent' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [16, 17, 18] },
    },
    {
      id: 'lcp-6',
      beat: 'case',
      label: 'What summaries lose',
      description:
        'Ask the compacted agent for “the number I mentioned early on” — a digit, not a decision — and it is gone. Summaries keep meaning, drop detail.',
      metrics: { turn: 53, toolCalls: 28, context: '3.6k tok', cost: '$0.03' },
      scene: withStates(
        scene(
          cu,
          cag,
          cmo,
          cold,
          csum,
          ceUA,
          ceAM,
          ceMA,
          ceAO,
          ceOS,
          ceSA,
          token('t-q', '“that number?”', { on: 'e-am', t: 0.5 }, { state: 'error' }),
          note('n2', 120, 300, 'Keep a verbatim log outside context if details must survive.', {
            w: 220,
            state: 'error',
            title: 'The catch',
          }),
        ),
        { cmo: 'error' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [11, 12, 13] },
    },
    {
      id: 'lcp-7',
      beat: 'recap',
      label: 'Compact deliberately',
      description:
        'Trigger on size or turn count; keep a generous tail; write the summary prompt around decisions and constraints; archive the verbatim log separately.',
      metrics: { turn: 53, toolCalls: 28, context: '3.6k tok', cost: '$0.03' },
      scene: withStates(
        scene(
          cu,
          cag,
          cmo,
          cold,
          csum,
          ceUA,
          ceAM,
          ceMA,
          ceAO,
          ceOS,
          ceSA,
          note('r1', 95, 300, 'Tail verbatim, head summarized.', { w: 200, title: '1 · Split' }),
          note('r2', 300, 315, 'Prompt for what must survive.', { w: 200, title: '2 · Choose' }),
          note('r3', 505, 300, 'Archive the raw log.', { w: 180, title: '3 · Archive' }),
        ),
        { cag: 'accent' },
      ),
      codeRef: { file: 'compact.ts', highlightLines: [3, 16, 17, 18, 19, 20] },
    },
  ],
};

/* ── l-rag ─────────────────────────────────────────────────────────────── */

const ru = node('user', 'user', 30, 185, 'You');
const rag = node('rect', 'agent', 145, 195, 'agent.ts');
const rmo = node('cloud', 'model', 380, 60, 'Claude');
const rdb = node('db', 'docs', 590, 45, 'docs', { sublabel: 'your corpus' });
const rctx = node('list', 'context', 590, 250, 'context', { sublabel: 'injected chunks', h: 95 });
const reUA = edge('e-ua', 'user', 'agent', { label: 'question' });
const reAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const reMA = edge('e-ma', 'model', 'agent', { label: 'tool_use: search', curve: -0.16 });
const reAD = edge('e-ad', 'agent', 'docs', { label: 'search' });
const reDA = edge('e-da', 'docs', 'agent', { label: 'top-k', curve: 0.3 });
const reAC = edge('e-ac', 'agent', 'context', { label: 'inject', curve: -0.25 });

const ragLesson: Lesson = {
  id: 'l-rag',
  title: 'Retrieval: the model files a request',
  minutes: 7,
  summary:
    'RAG is not a special API — it is the same agent loop with one more tool: search. The model asks for evidence, your code fetches it from the corpus, and the chunks enter context as citations.',
  code: [{ file: 'retrieve.ts', lang: 'ts', source: RAG_TS }],
  sources: [
    { title: 'Claude Platform Docs — Tool use: how it works', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
    { title: 'Anthropic — Building effective agents', url: 'https://www.anthropic.com/research/building-effective-agents' },
  ],
  steps: [
    {
      id: 'lr-1',
      beat: 'problem',
      label: 'The model cannot know your handbook',
      description:
        'Ask about your internal policy and the model either hedges or invents. Training data stopped before your handbook existed.',
      metrics: { turn: 1, toolCalls: 0, context: '64 tok', cost: '$0.0003' },
      scene: withStates(
        scene(ru, rag, rmo, rdb, rctx, reUA, reAM, reMA),
        { rmo: 'error' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [1, 2] },
    },
    {
      id: 'lr-2',
      beat: 'technique',
      label: 'Give it a search tool',
      description:
        'Declare search_docs like any other tool: name, description, schema. Nothing about the loop changes.',
      metrics: { turn: 1, toolCalls: 0, context: '82 tok', cost: '$0.0004' },
      scene: withStates(
        scene(ru, rag, rmo, rdb, rctx, reUA, reAM, reMA, reAD, reDA, reAC),
        { rag: 'accent', rdb: 'accent' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
    },
    {
      id: 'lr-3',
      beat: 'technique',
      label: 'The model files the request',
      description:
        'stop_reason "tool_use": search_docs({ query: "expense limits" }). The model chose the query — you did not hardcode it.',
      metrics: { turn: 2, toolCalls: 1, context: '131 tok', cost: '$0.0008' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          rdb,
          rctx,
          reUA,
          reAM,
          reMA,
          reAD,
          reDA,
          reAC,
          token('t-q', 'query', { on: 'e-ad', t: 0.5 }),
        ),
        { rmo: 'active', 'e-ma': 'active', 'e-ad': 'active', rag: 'active' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [15, 16, 17] },
    },
    {
      id: 'lr-4',
      beat: 'technique',
      label: 'Your code fetches top-k chunks',
      description:
        'The search runs against your corpus — full-text or vector — and returns the five most relevant chunks as the tool_result.',
      metrics: { turn: 2, toolCalls: 1, context: '131 tok', cost: '$0.0008' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          badge(rdb, 'docs', '5'),
          rctx,
          reUA,
          reAM,
          reMA,
          reAD,
          reDA,
          reAC,
          token('t-hits', 'top-5', { on: 'e-da', t: 0.5 }, { state: 'success' }),
        ),
        { rdb: 'success', 'e-da': 'active', rag: 'active' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [17, 18, 19, 20] },
    },
    {
      id: 'lr-5',
      beat: 'technique',
      label: 'Evidence enters the context',
      description:
        'Chunks flow into the messages array as the tool_result. The next call reads grounded text — the answer will cite it.',
      metrics: { turn: 3, toolCalls: 1, context: '412 tok', cost: '$0.0026' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          badge(rdb, 'docs', '5'),
          badge(rctx, 'context', '5'),
          reUA,
          reAM,
          reMA,
          reAD,
          reDA,
          reAC,
          token('t-inj', 'chunks', { on: 'e-ac', t: 0.5 }, { state: 'success' }),
        ),
        { rctx: 'accent', 'e-ac': 'active' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [20, 21] },
    },
    {
      id: 'lr-6',
      beat: 'insight',
      label: 'Retrieval is just a tool call',
      description:
        'RAG is not a new architecture — it is the agent loop with a corpus-backed tool. The model decides when to look; your code decides what is lookable.',
      metrics: { turn: 3, toolCalls: 1, context: '412 tok', cost: '$0.0026' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          rdb,
          rctx,
          reUA,
          reAM,
          reMA,
          reAD,
          reDA,
          reAC,
          note('n1', 110, 300, 'Same loop, one more tool. The pattern scales to any knowledge base.', {
            w: 225,
            state: 'accent',
            title: 'The insight',
          }),
        ),
        { rag: 'accent', rdb: 'accent', rmo: 'dim' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [1, 15] },
    },
    {
      id: 'lr-7',
      beat: 'case',
      label: 'A bad query returns bad evidence',
      description:
        'The model searches "money things" and gets three irrelevant chunks. Grounding is only as good as the query — reranking and better descriptions help.',
      metrics: { turn: 4, toolCalls: 2, context: '528 tok', cost: '$0.0034' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          rdb,
          rctx,
          reUA,
          reAM,
          reMA,
          reAD,
          reDA,
          reAC,
          token('t-bad', '“money things”', { on: 'e-ad', t: 0.5 }, { state: 'error' }),
          note('n2', 110, 295, 'Garbage in, confident garbage out. Rank, filter, cite.', {
            w: 215,
            state: 'error',
            title: 'Failure mode',
          }),
        ),
        { rdb: 'error', 'e-ad': 'error', rctx: 'error' },
      ),
      codeRef: { file: 'retrieve.ts', highlightLines: [3, 18, 19] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-memory',
  title: 'Memory & Context',
  blurb: 'The window fills up; compaction and retrieval push back.',
  lessons: [fillLesson, compactLesson, ragLesson],
};
