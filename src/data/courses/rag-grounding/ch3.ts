/**
 * Chapter 3 — Retrieval. The runtime pipeline: embed the question, take
 * top-k from the index, funnel candidates through a reranker, and ship
 * answers that carry their own receipts.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── s-ret-1: The retrieval call ───────────────────────────────────────── */

const RAG_CALL = `# rag_call.py -- the retrieval call your app owns, minus the SDK.
# retrieve() stands in for embed + ANN search; build_prompt() is
# the part that must be right: sources first, question last,
# and the budget enforced by dropping whole chunks, never mid-chunk.

def retrieve(question, k=3):
    """Stand-in for your vector search: (rank, text, score)."""
    hits = [
        ("c1", "The refund window is 30 days from delivery.", 0.91),
        ("c2", "Refunds are issued to the original card.", 0.74),
        ("c3", "The office is closed on weekends.", 0.21),
    ]
    ranked = sorted(hits, key=lambda h: -h[2])
    return ranked[:k]

def build_prompt(question, chunks, budget=900):
    header = "Answer ONLY from the sources. Cite them as [n].\\n\\n"
    used = len(header)
    parts = []
    for n, (cid, text, score) in enumerate(chunks, 1):
        piece = f"[{n}] {text}\\n"
        if used + len(piece) > budget:
            break                                 # never truncate a chunk
        parts.append(piece)
        used += len(piece)
    return header + "".join(parts) + f"\\nQuestion: {question}"

for cid, text, score in retrieve("refund window?"):
    print(f"[{cid}] {score:.2f}  {text}")
`;

const ru = node('user', 'u', 28, 180, 'user', { sublabel: 'one question' });
const rapp = node('rect', 'app', 140, 180, 'app', { sublabel: 'your code' });
const rret = node('pill', 'ret', 300, 185, 'retrieve', { w: 110, sublabel: 'embed + search' });
const rvdb = node('db', 'vdb', 300, 320, 'vector index', { badge: 'k=5' });
const rctx = node('doc', 'ctx', 470, 180, 'prompt', { w: 104, h: 80, sublabel: 'sources + question' });
const rmo = node('cloud', 'mo', 620, 180, 'LLM', { sublabel: 'reads the window' });
const rans = node('doc', 'ans', 640, 320, 'answer', { w: 90, h: 80 });
const reua = edge('e-ua', 'u', 'app', { label: 'question' });
const rear = edge('e-ar', 'app', 'ret', { label: 'call' });
const rerd = edge('e-rd', 'ret', 'vdb', { label: 'top-k' });
const redr = edge('e-dr', 'vdb', 'ret', { label: 'chunks + scores', dashed: true, curve: 0.25 });
const rerc = edge('e-rc', 'ret', 'ctx', { label: 'assemble' });
const recm = edge('e-cm', 'ctx', 'mo', { label: 'grounded call' });
const rema = edge('e-ma', 'mo', 'ans', { label: 'cited answer' });
const rzwin = zone('z-win', 445, 150, 145, 125, 'CONTEXT WINDOW');

const retrievalLesson: Lesson = {
  id: 's-ret-1',
  title: 'The retrieval call',
  minutes: 6,
  summary:
    'The retrieval call is a function you own: embed the question, take top-k from the index, assemble sources into the prompt the model reads from.',
  code: [{ file: 'rag_call.py', lang: 'python', source: RAG_CALL }],
  sources: [
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
    { title: 'OpenAI: File search tool', url: 'https://platform.openai.com/docs/assistants/tools/file-search' },
    { title: 'pgvector — open-source vector similarity search for Postgres', url: 'https://github.com/pgvector/pgvector' },
  ],
  metricLabels: { turn: null, toolCalls: 'Chunks', context: 'Context used', cost: 'p95 latency' },
  steps: [
    {
      id: 'kr-1',
      beat: 'problem',
      label: 'Paste-everything stops scaling',
      description:
        'The tempting shortcut: ship the whole corpus with every question. It works at ten documents and dies at ten thousand.',
      metrics: { toolCalls: 'all', context: '1.2M tok', cost: 'p95 12s' },
      scene: withStates(
        scene(ru, rapp, reua, note('n1', 140, 60, 'Ten docs, fine. Ten thousand: the bill and the latency explode.', { w: 200, state: 'error', title: 'The shortcut' })),
        { u: 'active', app: 'error' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [1, 2, 3, 4] },
    },
    {
      id: 'kr-2',
      beat: 'technique',
      label: 'One call, a known shape',
      description:
        'Every RAG application is this shape: retrieve(question, k), assemble a prompt, call the model. The art lives inside each box.',
      metrics: { toolCalls: 'k', context: 'k chunks', cost: 'p95 —' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, note('n2', 140, 60, 'retrieve -> assemble -> answer. One function, four decisions.', { w: 200, state: 'accent', title: 'The shape' })),
        { ret: 'accent', vdb: 'dim', ctx: 'dim', mo: 'dim', ans: 'dim' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [6, 16] },
    },
    {
      id: 'kr-3',
      beat: 'technique',
      label: 'Embed the question',
      description:
        'The question becomes a vector at request time — milliseconds of work, and it must use the same embedder the corpus used.',
      metrics: { toolCalls: '0', context: '0 tok', cost: 'p95 0.3s' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, token('t-q', 'question', { on: 'e-ua', t: 0.6 }, { state: 'accent' }), note('n3', 140, 60, 'Embed at request time. Same model as the index — always.', { w: 200, state: 'accent', title: 'Query side' })),
        { u: 'active', app: 'active', ret: 'accent', 'e-ua': 'active', 'e-ar': 'active' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [6, 7, 13, 14] },
    },
    {
      id: 'kr-4',
      beat: 'technique',
      label: 'Ask the index for top-k',
      description:
        'One call returns the k closest chunks, scores attached. k is your context budget measured in chunks.',
      metrics: { toolCalls: '0', context: '0 tok', cost: 'p95 0.5s' },
      scene: withStates(
        scene(ru, rapp, rret, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, badge(rvdb, 'vdb', 'k=5'), token('t-k', 'k=5', { on: 'e-rd', t: 0.5 }, { state: 'accent' }), note('n4', 140, 60, 'ANN search: approximate, fast, and good enough at this scale.', { w: 200, state: 'accent', title: 'The search' })),
        { ret: 'active', vdb: 'accent', 'e-rd': 'active' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [13, 14] },
    },
    {
      id: 'kr-5',
      beat: 'technique',
      label: 'Chunks come back',
      description:
        'The chunks return with their similarity scores riding along — numbers the next stages will use to filter and cite.',
      metrics: { toolCalls: '5', context: '0 tok', cost: 'p95 0.7s' },
      scene: withStates(
        scene(ru, rapp, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, badge(rret, 'ret', '5 hits'), token('t-c1', 'c1 0.91', { on: 'e-dr', t: 0.5 }, { state: 'accent' }), note('n5', 140, 300, 'Scores ride along for filtering, reranking and citations.', { w: 160, state: 'accent', title: 'The payload' })),
        { vdb: 'success', 'e-dr': 'active', ret: 'success' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [8, 9, 10, 11, 12] },
    },
    {
      id: 'kr-6',
      beat: 'technique',
      label: 'Assemble the window',
      description:
        'Your code writes the prompt: sources first and numbered, the rules in the header, the question last. The model never sees anything you did not place there.',
      metrics: { toolCalls: '5', context: '1,840 tok', cost: 'p95 0.9s' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, token('p1', '[1]', { x: 478, y: 236 }, { state: 'accent' }), token('p2', '[2]', { x: 508, y: 236 }, { state: 'accent' }), token('p3', '[3]', { x: 538, y: 236 }, { state: 'accent' }), note('n6', 140, 60, 'Sources, rules, question. The order is load-bearing.', { w: 200, state: 'accent', title: 'Assembly' })),
        { ctx: 'accent', 'z-win': 'accent', 'e-rc': 'active' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [17, 18, 20, 21, 26] },
    },
    {
      id: 'kr-7',
      beat: 'technique',
      label: 'Read and answer',
      description:
        'The model reads the window and answers from it. The answer carries citation markers, because the prompt demanded them.',
      metrics: { toolCalls: '5', context: '1,840 tok', cost: 'p95 2.1s' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, reua, rear, rerd, redr, rerc, recm, rema, rzwin, token('p1', '[1]', { x: 478, y: 236 }), token('p2', '[2]', { x: 508, y: 236 }), badge(rans, 'ans', '[1][2]'), token('t-a', 'answer', { on: 'e-cm', t: 0.6 }, { state: 'accent' }), note('n7', 140, 300, 'Read, then answer. The window did the remembering.', { w: 160, state: 'success', title: 'Grounded' })),
        { ctx: 'active', 'e-cm': 'active', mo: 'active', ans: 'success' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [17, 26, 28, 29] },
    },
    {
      id: 'kr-8',
      beat: 'insight',
      label: 'You own the seam',
      description:
        'The model never sees your corpus — only what your function hands it. Retrieval quality is application code quality; there is no model setting that fixes it.',
      metrics: { toolCalls: '5', context: '1,840 tok', cost: 'p95 2.1s' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, note('n8', 140, 60, 'Garbage in the window, garbage in the answer. The seam is yours.', { w: 200, state: 'accent', title: 'Ownership' })),
        { ret: 'accent', ctx: 'accent', mo: 'dim', ans: 'dim' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [16, 17, 26] },
    },
    {
      id: 'kr-9',
      beat: 'case',
      label: 'k too generous',
      description:
        'Twenty chunks, 14,000 tokens: the bill goes up, focus goes down, and the one fact that mattered drowns in the middle of the window.',
      metrics: { toolCalls: '20', context: '14,200 tok', cost: 'p95 3.4s' },
      scene: withStates(
        scene(ru, rapp, rret, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, badge(rvdb, 'vdb', 'k=20'), badge(rctx, 'ctx', '20 srcs'), note('n9', 140, 300, 'More context is not more correctness. The window needs curation.', { w: 160, state: 'error', title: 'Overflow' })),
        { vdb: 'error', ctx: 'error', ans: 'dim' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [16, 22, 23] },
    },
    {
      id: 'kr-10',
      beat: 'case',
      label: 'k too stingy',
      description:
        'One chunk, and the second fact needed lived in chunk two. k interacts with chunk size — tune them together, never alone.',
      metrics: { toolCalls: '1', context: '412 tok', cost: 'p95 1.2s' },
      scene: withStates(
        scene(ru, rapp, rret, rctx, rmo, reua, rear, rerd, redr, rerc, recm, rema, rzwin, badge(rvdb, 'vdb', 'k=1'), badge(rans, 'ans', 'missing'), note('n10', 140, 300, 'The fact existed in the index. k=1 never picked it up.', { w: 160, state: 'error', title: 'Starved' })),
        { vdb: 'error', ans: 'error', ret: 'error' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [14] },
    },
    {
      id: 'kr-11',
      beat: 'insight',
      label: 'k is a measured dial',
      description:
        'Plot hit-rate@k on a labeled test set and pick the knee — the point where recall stops improving. Chapter 4 builds exactly that harness.',
      metrics: { toolCalls: '5', context: '1,840 tok', cost: 'p95 2.1s' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, note('n11', 140, 60, 'The right k is where recall stops improving. Measure, then pick.', { w: 200, state: 'accent', title: 'Measured' })),
        { vdb: 'accent', ans: 'success' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [6, 14] },
    },
    {
      id: 'kr-12',
      beat: 'recap',
      label: 'The call you own',
      description:
        'Embed with the corpus model, fetch top-k with scores, assemble sources first and rules in the header. That one function is where RAG quality lives.',
      metrics: { toolCalls: '5', context: '1,840 tok', cost: 'p95 2.1s' },
      scene: withStates(
        scene(ru, rapp, rret, rvdb, rctx, rmo, rans, reua, rear, rerd, redr, rerc, recm, rema, rzwin, note('r1', 140, 60, 'Same embedder, both sides.', { w: 200, title: '1 · Embed' }), note('r2', 140, 300, 'top-k, scores attached.', { w: 160, title: '2 · Fetch' }), note('r3', 420, 320, 'Sources first, rules, question.', { w: 190, state: 'accent', title: '3 · Assemble' })),
        { ret: 'success', vdb: 'success', ctx: 'success', ans: 'success' },
      ),
      codeRef: { file: 'rag_call.py', highlightLines: [6, 14, 16, 17, 26] },
    },
  ],
};

/* ── s-ret-2: Reranking: second opinions ───────────────────────────────── */

const RERANK = `# rerank.py -- the two-stage funnel. Stage 1 (ANN) is cheap and wide;
# stage 2 rescores the shortlist. Real rerankers are cross-encoder
# models that read query and chunk together; this lexical stand-in
# exists to show the pattern, not to impersonate one.

CANDIDATES = [
    # (id, stage1_score, relevance) -- relevance stands in for what
    # a real reranker would return for this (query, chunk) pair.
    ("c1", 0.91, 0.35), ("c2", 0.83, 0.88), ("c3", 0.77, 0.10),
    ("c4", 0.70, 0.62), ("c5", 0.65, 0.30),
]

def rerank(candidates, k=3):
    # the trick: stage 2 reorders, so stage 1's ranking is forgotten
    return sorted(candidates, key=lambda c: -c[2])[:k]

stage1 = [cid for cid, _, _ in CANDIDATES]
stage2 = [cid for cid, _, _ in rerank(CANDIDATES)]
print("stage 1 order:", stage1)
print("after rerank: ", stage2)
`;

const wq = node('pill', 'q', 30, 190, 'query', { w: 100 });
const wcand = node('list', 'cand', 180, 175, 'candidates', { badge: '5' });
const wrr = node('pill', 'rr', 390, 185, 'reranker', { sublabel: 'query + chunk' });
const wtop = node('list', 'top', 570, 175, 'top-k', { badge: '5' });
const we1 = edge('e-1', 'q', 'cand', { label: 'stage 1 · ANN' });
const we2 = edge('e-2', 'cand', 'rr', { label: 'rescore' });
const we3 = edge('e-3', 'rr', 'top', { label: 'stage 2 · precision' });

const rerankLesson: Lesson = {
  id: 's-ret-2',
  title: 'Reranking: second opinions',
  minutes: 5,
  summary:
    'Reranking is a second, narrower opinion: retrieve wide and cheap, rescore the shortlist pair by pair, and let relevance — not similarity — set the context.',
  code: [{ file: 'rerank.py', lang: 'python', source: RERANK }],
  sources: [
    { title: 'Cohere: Rerank guide', url: 'https://docs.cohere.com/docs/rerank-guide' },
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
  ],
  metricLabels: { turn: null, toolCalls: 'Reranked', context: 'Context used', cost: 'p95 latency' },
  steps: [
    {
      id: 'rr-1',
      beat: 'problem',
      label: 'Top-5, but not THE five',
      description:
        'Cosine ranked five near-misses into your context. Similar meaning is not the same as useful for this particular question.',
      metrics: { toolCalls: '0', context: '5 near-misses', cost: 'p95 0.9s' },
      scene: withStates(
        scene(wq, wcand, wtop, we1, note('n1', 240, 40, 'Keyword-heavy chunks ranked high by cosine, none of them answer the question.', { w: 240, state: 'error', title: 'Near-misses' })),
        { q: 'active', cand: 'error', top: 'error' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [6, 7, 8, 9, 10] },
    },
    {
      id: 'rr-2',
      beat: 'technique',
      label: 'Retrieve wide, cheaply',
      description:
        'Stage 1 optimizes recall: a fast ANN search over the whole index pulls fifty plausible candidates in milliseconds.',
      metrics: { toolCalls: '0', context: '50 candidates', cost: 'p95 0.9s' },
      scene: withStates(
        scene(wq, wrr, wtop, we1, we2, we3, badge(wcand, 'cand', '50'), note('n2', 240, 40, 'Wide and cheap on purpose: the shortlist only has to CONTAIN the answer.', { w: 240, state: 'accent', title: 'Stage 1' })),
        { cand: 'accent', 'e-1': 'active' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [1] },
    },
    {
      id: 'rr-3',
      beat: 'technique',
      label: 'The reranker reads pairs',
      description:
        'A cross-encoder reads the query AND one chunk together, then scores how well they fit — a judgment cosine similarity cannot make.',
      metrics: { toolCalls: '0', context: '50 candidates', cost: 'p95 0.9s' },
      scene: withStates(
        scene(wq, wrr, wtop, we1, we2, we3, badge(wcand, 'cand', '50'), note('n3', 240, 320, 'Reading query and chunk together is what lets it judge actual relevance.', { w: 240, state: 'accent', title: 'Cross-encoder' })),
        { rr: 'accent' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [2, 3, 4] },
    },
    {
      id: 'rr-4',
      beat: 'technique',
      label: 'Score all fifty',
      description:
        'Fifty scored pairs is fifty model evaluations. Cheap on a shortlist; impossible over the whole index — which is why the funnel exists.',
      metrics: { toolCalls: '50', context: '50 candidates', cost: 'p95 1.2s' },
      scene: withStates(
        scene(wq, wtop, we1, we2, we3, badge(wcand, 'cand', '50'), badge(wrr, 'rr', 'scored 50'), token('t-s', 'pair 17', { on: 'e-2', t: 0.5 }, { state: 'accent' }), note('n4', 240, 320, 'Every candidate gets its own (query, chunk) evaluation.', { w: 240, title: 'The bill' })),
        { cand: 'active', rr: 'active', 'e-2': 'active' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [7, 8, 9, 10] },
    },
    {
      id: 'rr-5',
      beat: 'technique',
      label: 'Keep only what fits',
      description:
        'Sort by rerank score and cut at k. The context budget is now spent on relevance, not raw similarity.',
      metrics: { toolCalls: '50', context: '5 kept', cost: 'p95 1.3s' },
      scene: withStates(
        scene(wq, wrr, we1, we2, we3, badge(wcand, 'cand', '50'), badge(wtop, 'top', '5'), token('t-k', 'top 5', { on: 'e-3', t: 0.5 }, { state: 'success' }), note('n5', 240, 40, 'Fifty in, five out. The window gets the judged ones.', { w: 240, state: 'success', title: 'Stage 2 out' })),
        { rr: 'success', 'e-3': 'active', top: 'accent' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [13, 14, 15] },
    },
    {
      id: 'rr-6',
      beat: 'technique',
      label: 'The order changed',
      description:
        'The keyword-heavy chunk that ranked first by cosine falls to fourth. Retrieval found; the reranker judged — and their rankings disagree.',
      metrics: { toolCalls: '50', context: '5 kept', cost: 'p95 1.3s' },
      scene: withStates(
        scene(wq, wrr, we1, we2, we3, badge(wcand, 'cand', '50'), badge(wtop, 'top', '5'), token('t-c7', 'c7 -> 1st', { on: 'e-3', t: 0.7 }, { state: 'accent' }), note('n6', 240, 320, 'c7: mediocre similarity, real relevance. Up it goes.', { w: 240, state: 'accent', title: 'Reordered' })),
        { top: 'active', 'e-3': 'active', cand: 'dim' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [14, 15, 17, 18] },
    },
    {
      id: 'rr-7',
      beat: 'insight',
      label: 'A funnel, not a filter',
      description:
        'Wide and cheap first, narrow and expensive second: fifty candidates, five kept, cost bounded by design at every step.',
      metrics: { toolCalls: '50', context: '5 kept', cost: 'p95 1.3s' },
      scene: withStates(
        scene(wq, wrr, we1, we2, we3, badge(wcand, 'cand', '50'), badge(wtop, 'top', '5'), note('n7', 240, 40, 'Recall wide, precision narrow. The funnel bounds the cost.', { w: 240, state: 'accent', title: 'The pattern' })),
        { cand: 'success', rr: 'success', top: 'success' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [1, 13, 15] },
    },
    {
      id: 'rr-8',
      beat: 'case',
      label: 'Rerank latency for nothing',
      description:
        'A forty-chunk corpus gains nothing from reranking and still pays the added latency. Skip the stage until the eval asks for it.',
      metrics: { toolCalls: '40', context: '5 kept', cost: 'p95 2.3s' },
      scene: withStates(
        scene(wq, wtop, we1, we2, we3, badge(wcand, 'cand', '40'), badge(wrr, 'rr', '+300ms'), note('n8', 240, 320, 'Same five chunks in, same five out — 300ms spent anyway.', { w: 240, state: 'error', title: 'No-op tax' })),
        { rr: 'error', top: 'dim' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [13, 15] },
    },
    {
      id: 'rr-9',
      beat: 'case',
      label: 'The funnel has a ceiling',
      description:
        'The reranker can only reorder what retrieval surfaced. If the right chunk sits at rank 60, it never gets judged — widen recall or fix chunking first.',
      metrics: { toolCalls: '50', context: '5 kept', cost: 'p95 1.3s' },
      scene: withStates(
        scene(wq, wrr, wtop, we1, we2, we3, badge(wcand, 'cand', '50'), token('t-x', 'rank 60', { at: 'cand' }, { state: 'error' }), note('n9', 240, 320, 'Stage 2 cannot rescue a candidate stage 1 dropped.', { w: 240, state: 'error', title: 'Ceiling' })),
        { cand: 'error', rr: 'dim', top: 'error' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [1, 2] },
    },
    {
      id: 'rr-10',
      beat: 'recap',
      label: 'Wide, then wise',
      description:
        'ANN pulls candidates, the reranker judges pairs, top-k enters the context. Add the second stage when the eval — not the vibe — says similarity is not enough.',
      metrics: { toolCalls: '50', context: '5 kept', cost: 'p95 1.3s' },
      scene: withStates(
        scene(wq, wrr, we1, we2, we3, badge(wcand, 'cand', '50'), badge(wtop, 'top', '5'), note('r1', 240, 40, 'Stage 1: cheap and wide.', { w: 240, title: '1 · Recall' }), note('r2', 240, 320, 'Stage 2: expensive and narrow.', { w: 240, title: '2 · Precision' }), note('r3', 580, 300, 'Keep k, cite every one.', { w: 140, state: 'accent', title: '3 · Context' })),
        { cand: 'success', rr: 'success', top: 'success' },
      ),
      codeRef: { file: 'rerank.py', highlightLines: [1, 15, 19, 20] },
    },
  ],
};

/* ── s-ret-3: Citations you can verify ─────────────────────────────────── */

const CITATIONS = `# citations.py -- verify before you render. A citation is a claim
# about your data: [n] must exist in the retrieved context, and each
# figure must be findable in the chunk its sentence points at.
# Two checks, zero model calls.

import re

CONTEXT = {
    1: "The refund window is 30 days from delivery.",
    2: "The office is open Monday to Friday.",
}
ANSWER = "You have [1] 30 days to request a refund. We ship [2] daily."

def verify(answer, context):
    problems = []
    for sentence in re.split(r"(?<=[.!?])\\s+", answer):
        nums = [int(m) for m in re.findall(r"\\[(\\d+)\\]", sentence)]
        figures = re.findall(r"\\d+ days", sentence)
        for n in nums:
            if n not in context:
                problems.append(f"[{n}] does not exist in the context")
                continue
            for figure in figures:
                if figure not in context[n]:
                    problems.append(f"'{figure}' not found in [{n}]")
    return problems

issues = verify(ANSWER, CONTEXT)
print(issues or "all citations check out")
`;

const ca = node('doc', 'ans', 120, 60, 'answer', { w: 110, h: 84, badge: '[1][2]' });
const cc1 = node('pill', 'c1', 400, 40, 'chunk c1', { w: 120, sublabel: 'refund 30 days' });
const cc2 = node('pill', 'c2', 400, 120, 'chunk c2', { w: 120, sublabel: 'ship Mon-Fri' });
const cver = node('diamond', 'ver', 250, 230, 'span there?', { w: 116, h: 84 });
const cout = node('list', 'out', 560, 220, 'sources UI', { w: 140, sublabel: 'audit trail' });
const cfake = node('pill', 'fake', 400, 200, '[3] ?', { w: 90 });
const ce1 = edge('e-1', 'ans', 'c1', { label: '[1]' });
const ce2 = edge('e-2', 'ans', 'c2', { label: '[2]' });
const ce3 = edge('e-3', 'ans', 'ver', { label: 'verify', curve: 0.2 });
const ce4 = edge('e-4', 'ver', 'out', { label: 'render', dashed: true });
const ce5 = edge('e-5', 'ans', 'fake', { label: '[3]', dashed: true });

const citationLesson: Lesson = {
  id: 's-ret-3',
  title: 'Citations you can verify',
  minutes: 5,
  summary:
    'A citation is a pointer your code must verify: the number must exist and the claim must be findable in the chunk it names.',
  code: [{ file: 'citations.py', lang: 'python', source: CITATIONS }],
  sources: [
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
    { title: 'Retrieval-Augmented Generation paper (Lewis et al.)', url: 'https://arxiv.org/abs/2005.11401' },
  ],
  metricLabels: { turn: null, toolCalls: 'Citations', context: 'Verified', cost: null },
  steps: [
    {
      id: 'rc-1',
      beat: 'problem',
      label: 'A number with no address',
      description:
        '"You have 30 days," says the answer. Says who? Without a pointer to a source, every number in every answer is unverifiable.',
      metrics: { toolCalls: '0', context: 'none cited' },
      scene: withStates(
        scene(ca, note('n1', 60, 200, 'The claim may be right. Nothing here lets a user check.', { w: 170, state: 'error', title: 'Unverifiable' })),
        { ans: 'error' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [1, 2, 3, 4] },
    },
    {
      id: 'rc-2',
      beat: 'technique',
      label: 'Ask the model to cite',
      description:
        'The prompt ends with one extra sentence: answer only from the sources and cite them as [n]. The model complies — usually.',
      metrics: { toolCalls: '1', context: 'prompt rule' },
      scene: withStates(
        scene(ca, cc1, cc2, ce1, ce2, note('n2', 60, 200, 'One instruction line turns prose into claims with pointers.', { w: 170, state: 'accent', title: 'The ask' })),
        { ans: 'accent', c1: 'accent', c2: 'accent' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [12] },
    },
    {
      id: 'rc-3',
      beat: 'technique',
      label: 'The chip is a pointer',
      description:
        '[1] means chunk one of what YOUR code retrieved. Your program resolves the number to the chunk — the model never does.',
      metrics: { toolCalls: '2', context: '2 mapped' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, ce1, ce2, ce3, ce4, note('n3', 590, 60, 'n maps to chunk n of the retrieved set, in your code.', { w: 150, state: 'accent', title: 'Resolution' })),
        { ans: 'active', c1: 'active', 'e-1': 'active' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [8, 9, 10, 11] },
    },
    {
      id: 'rc-4',
      beat: 'technique',
      label: 'Verify the span exists',
      description:
        'The check: does the figure the sentence cites actually appear in the chunk it points at? A substring test — no model call.',
      metrics: { toolCalls: '2', context: '2 verified' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, ce1, ce2, ce3, ce4, token('t-sp', '"30 days"', { on: 'e-3', t: 0.5 }, { state: 'accent' }), note('n4', 590, 60, '"30 days" must appear inside chunk c1. It does. Pass.', { w: 150, state: 'accent', title: 'Span check' })),
        { ver: 'accent', 'e-3': 'active', c1: 'active' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [17, 18, 23, 24, 25] },
    },
    {
      id: 'rc-5',
      beat: 'technique',
      label: 'Render the audit trail',
      description:
        'The sources footer is generated from verified chips only. Users can click through to the exact chunk every claim came from.',
      metrics: { toolCalls: '2', context: '2 verified' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, ce1, ce2, ce3, ce4, note('n5', 60, 320, 'Citations users can click are citations they will trust.', { w: 170, state: 'success', title: 'The receipt' })),
        { ver: 'success', 'e-4': 'active', out: 'success', ans: 'success' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [28, 29] },
    },
    {
      id: 'rc-6',
      beat: 'technique',
      label: 'Citations discipline the model',
      description:
        'Requiring [n] markers measurably cuts invention: every claim must anchor to visible text, which leaves less room to make things up.',
      metrics: { toolCalls: '2', context: '2 verified' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, ce1, ce2, ce3, ce4, note('n6', 60, 320, 'The format is a leash: no anchor, no claim.', { w: 170, state: 'accent', title: 'Side effect' })),
        { ans: 'accent', c1: 'success', c2: 'success' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [2, 3, 4] },
    },
    {
      id: 'rc-7',
      beat: 'case',
      label: 'The invented citation',
      description:
        '[3] looks fine in prose — but only two chunks were retrieved. Check n against the retrieved set before anything reaches the screen.',
      metrics: { toolCalls: '2', context: '1 fake' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, cfake, ce1, ce2, ce3, ce4, ce5, note('n7', 590, 160, 'There is no chunk three. Render nothing for it.', { w: 150, state: 'error', title: 'Invented' })),
        { fake: 'error', 'e-5': 'error', ans: 'error' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [20, 21, 22] },
    },
    {
      id: 'rc-8',
      beat: 'case',
      label: 'The wrong-address citation',
      description:
        '[2] exists, but it points at shipping hours while the claim is about refunds. The span check catches the mismatch the number check cannot.',
      metrics: { toolCalls: '2', context: '1 wrong' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, cfake, ce1, ce2, ce3, ce4, ce5, note('n8', 590, 160, '"30 days" is nowhere in chunk c2. Flag and drop the marker.', { w: 150, state: 'error', title: 'Wrong address' })),
        { c2: 'error', 'e-2': 'error', ver: 'error' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [23, 24, 25] },
    },
    {
      id: 'rc-9',
      beat: 'insight',
      label: 'Verification is cheap code',
      description:
        'A regex for [n], a substring check for the span. Fifty lines of plain code, run before display, every single time.',
      metrics: { toolCalls: '2', context: '2 verified' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, cfake, ce1, ce2, ce3, ce4, ce5, note('n9', 60, 320, 'No model in the verification loop. Deterministic and instant.', { w: 170, state: 'accent', title: 'Cheap checks' })),
        { ver: 'success', out: 'success' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [14, 15, 16, 17] },
    },
    {
      id: 'rc-10',
      beat: 'insight',
      label: 'Cited does not mean true',
      description:
        'A verified citation proves the model read the source — not that the source was current or correct. Keeping sources honest is the next chapter.',
      metrics: { toolCalls: '2', context: '2 verified' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, cfake, ce1, ce2, ce3, ce4, ce5, note('n10', 60, 320, 'The pointer proves reading. It cannot prove truth.', { w: 170, state: 'accent', title: 'Limits' })),
        { out: 'dim', ver: 'dim', c1: 'dim' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [2, 3] },
    },
    {
      id: 'rc-11',
      beat: 'recap',
      label: 'Ship the receipt',
      description:
        'Cite as [n], resolve n in your code, verify the span before rendering. The answer ships with an audit trail — that is what users actually trust.',
      metrics: { toolCalls: '2', context: '2 verified' },
      scene: withStates(
        scene(ca, cc1, cc2, cver, cout, cfake, ce1, ce2, ce3, ce4, ce5, note('r1', 60, 200, 'Cite as [n].', { w: 170, title: '1' }), note('r2', 590, 320, 'Verify the span in code.', { w: 150, title: '2' }), note('r3', 590, 60, 'Render the audit trail.', { w: 150, title: '3' })),
        { ans: 'success', c1: 'success', c2: 'success', out: 'success' },
      ),
      codeRef: { file: 'citations.py', highlightLines: [12, 14, 28] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-retrieve',
  title: 'Retrieval',
  blurb: 'The runtime pipeline: search, funnel, and answers that carry their own receipts.',
  lessons: [retrievalLesson, rerankLesson, citationLesson],
};
