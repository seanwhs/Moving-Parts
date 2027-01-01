/**
 * Chapter 2 — Chunking & Embedding. Cut documents into retrievable
 * units and turn text into geometry that search can rank. The chunk is
 * the unit of relevance; the embedding is what makes meaning searchable.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── s-chk-1: Chunking strategies ──────────────────────────────────────── */

const CHUNKER = `# chunker.py -- overlap-aware chunking, hand-rolled so the seams show.
# Pack whole paragraphs up to max_chars; fall back to splitting only
# when one paragraph alone exceeds the cap. Each chunk keeps an
# overlap tail so a fact cut by a boundary survives in both neighbors.

def chunk(text, max_chars=500, overlap=80):
    paras = [p.strip() for p in text.split("\\n\\n") if p.strip()]
    pieces, cur = [], ""
    for para in paras:
        candidate = f"{cur}\\n\\n{para}" if cur else para
        if len(candidate) <= max_chars:
            cur = candidate                       # still fits: keep packing
            continue
        if cur:
            pieces.append(cur)
        cur = para if len(para) <= max_chars else para[:max_chars]
    if cur:
        pieces.append(cur)

    out = []
    for i, piece in enumerate(pieces):
        head = pieces[i - 1][-overlap:] if i > 0 else ""
        out.append({"id": f"c{i + 1}", "heading": None, "text": (head + piece).strip()})
    return out

doc = open("handbook.md", encoding="utf-8").read()
for c in chunk(doc):
    print(c["id"], len(c["text"]), c["text"][:40].replace("\\n", " "))
`;

const ksrc = node('doc', 'src', 50, 150, 'handbook.md', { w: 110, h: 90, sublabel: '12,400 chars' });
const ksplit = node('pill', 'split', 240, 170, 'splitter', { w: 110, sublabel: 'one window' });
const ksrcEdge = edge('e-src', 'src', 'split', { label: 'chars' });
const kc1 = node('pill', 'c1', 450, 40, 'chunk c1', { w: 130 });
const kc2 = node('pill', 'c2', 450, 105, 'chunk c2', { w: 130 });
const kc3 = node('pill', 'c3', 450, 170, 'chunk c3', { w: 130 });
const kc4 = node('pill', 'c4', 450, 235, 'chunk c4', { w: 130 });
const kmore = node('pill', 'more', 450, 300, '... 21 more', { w: 100, h: 36 });
const kes1 = edge('e-s1', 'split', 'c1', { label: '' });
const kes2 = edge('e-s2', 'split', 'c2', { label: '' });
const kes3 = edge('e-s3', 'split', 'c3', { label: '' });
const kes4 = edge('e-s4', 'split', 'c4', { label: '' });
const kheads = node('list', 'heads', 40, 300, 'headings', { w: 130, h: 80, sublabel: '2.1 · 2.2 · 2.3' });
const ktb = node('pill', 'tb', 450, 300, 'pricing table', { w: 110, sublabel: 'rows 3-4' });

const chunkingLesson: Lesson = {
  id: 's-chk-1',
  title: 'Chunking strategies',
  minutes: 6,
  summary:
    'Chunking decides the unit of retrieval: one idea per chunk, boundaries at headings and paragraphs, overlap as insurance against cuts.',
  code: [{ file: 'chunker.py', lang: 'python', source: CHUNKER }],
  sources: [
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
    { title: 'LlamaIndex: Production RAG practices', url: 'https://docs.llamaindex.ai/en/stable/optimizing/production_rag/' },
    { title: 'OpenAI: File search tool', url: 'https://platform.openai.com/docs/assistants/tools/file-search' },
  ],
  metricLabels: { turn: null, toolCalls: 'Chunks', context: 'Context chars', cost: 'Index size' },
  steps: [
    {
      id: 'kc-1',
      beat: 'problem',
      label: 'Paste the whole doc',
      description:
        'The obvious move: answer one question by shipping all 12,400 characters. Costly, slow, and mostly noise for any single question.',
      metrics: { toolCalls: '1 chunk', context: '12,400 ch', cost: '0 vectors' },
      scene: withStates(
        scene(ksrc, note('n1', 300, 60, 'Every question pays for every page. This does not scale past a handful of documents.', { w: 200, state: 'error', title: 'Whole-doc prompt' })),
        { src: 'accent' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [1, 2, 3, 4] },
    },
    {
      id: 'kc-2',
      beat: 'problem',
      label: 'Shred it too fine',
      description:
        'Split on every line break and retrieval finds sentence halves — text that matches the query without carrying the meaning.',
      metrics: { toolCalls: '380 chunks', context: '8 × 38 ch', cost: '380 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc3, kc4, kmore, kes1, kes2, kes3, kes4, badge(kc1, 'c1', '38 ch'), badge(kc2, 'c2', '38 ch'), note('n2', 615, 60, 'Fragments match keywords, but the idea they belonged to is gone.', { w: 135, state: 'error', title: 'Too fine' })),
        { split: 'error', c1: 'error', c2: 'error', c3: 'error', c4: 'error' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [7] },
    },
    {
      id: 'kc-3',
      beat: 'technique',
      label: 'Fixed-size windows',
      description:
        'The classic: cut every 500 characters. Chunks are uniform, predictable, and the ranges tell you where each one sits in the document.',
      metrics: { toolCalls: '25 chunks', context: '500 ch', cost: '25 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kmore, kes1, kes2, kes3, kes4, badge(kc1, 'c1', '0-500'), badge(kc2, 'c2', '420-920'), badge(kc3, 'c3', '840-1340'), badge(kc4, 'c4', '1260-1760'), note('n3', 615, 60, '500-char windows with 80 chars shared between neighbors.', { w: 135, state: 'accent', title: 'Windows' })),
        { split: 'accent', c1: 'accent', c2: 'accent', c3: 'accent', c4: 'accent' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [6, 10, 11, 12] },
    },
    {
      id: 'kc-4',
      beat: 'technique',
      label: 'Why chunks overlap',
      description:
        'A fact that straddles the cut appears whole in both neighbors. Overlap is insurance: retrieval may land on either chunk and still find the sentence.',
      metrics: { toolCalls: '25 chunks', context: '580 ch', cost: '25 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc3, kc4, kmore, kes1, kes2, kes3, kes4, badge(kc1, 'c1', '+80'), badge(kc2, 'c2', '+80'), note('n4', 615, 60, 'The boundary sentence lives in c1 AND c2. One of them will be enough.', { w: 135, state: 'accent', title: 'Overlap' })),
        { c1: 'active', c2: 'active', 'e-s1': 'active', 'e-s2': 'active' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [20, 21, 22, 23] },
    },
    {
      id: 'kc-5',
      beat: 'technique',
      label: 'Follow the headings',
      description:
        'When the document has structure, use it: split at headings first, then pack sections up to the size cap. Authors already unitized meaning for you.',
      metrics: { toolCalls: '14 chunks', context: '1 section', cost: '14 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kmore, kes1, kes2, kes3, kes4, kheads, badge(kc1, 'c1', 'sec 2.1'), badge(kc2, 'c2', 'sec 2.1'), badge(kc3, 'c3', 'sec 2.2'), badge(kc4, 'c4', 'sec 2.3'), note('n5', 615, 60, 'Sections are how the author already chunked the ideas. Honor them.', { w: 135, state: 'accent', title: 'Structure' })),
        { heads: 'accent', split: 'accent', c1: 'accent', c2: 'accent', c3: 'accent', c4: 'accent' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [7, 8] },
    },
    {
      id: 'kc-6',
      beat: 'technique',
      label: 'A chunk carries its address',
      description:
        'Store the document id, the heading and the position with every chunk. Citations, filters and re-indexing will all need this later.',
      metrics: { toolCalls: '14 chunks', context: '1 section', cost: '14 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc2, kc4, kmore, kes1, kes2, kes3, kes4, kheads, badge(kc1, 'c1', 'doc1 §2.1'), badge(kc3, 'c3', 'doc1 §2.2'), note('n6', 615, 60, 'doc id + heading + offset ride along with the vector, forever.', { w: 135, state: 'accent', title: 'Address' })),
        { c1: 'success', c3: 'success', heads: 'success' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [23] },
    },
    {
      id: 'kc-7',
      beat: 'technique',
      label: 'Pack paragraphs, not bytes',
      description:
        'The better default: pack whole paragraphs up to the cap and only split inside one when it alone is too long. Boundaries land where meaning does.',
      metrics: { toolCalls: '12 chunks', context: '1 section', cost: '12 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc3, kc4, kmore, kes1, kes2, kes3, kes4, badge(kc1, 'c1', '3 paras'), badge(kc2, 'c2', '2 paras'), note('n7', 615, 200, 'Paragraph packing keeps sentences whole; windows are the fallback.', { w: 135, state: 'accent', title: 'Packing' })),
        { split: 'success', c1: 'success', c2: 'success', c3: 'success', c4: 'success' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [9, 10, 11, 12, 13] },
    },
    {
      id: 'kc-8',
      beat: 'insight',
      label: 'The chunk is the unit of relevance',
      description:
        'You will never retrieve half a chunk. Whatever shares a chunk is retrieved together — so keep one idea per chunk and the ranking stays sharp.',
      metrics: { toolCalls: '12 chunks', context: '1 section', cost: '12 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc1, kc2, kc3, kc4, kmore, kes1, kes2, kes3, kes4, kheads, note('n8', 615, 200, 'Retrieval returns whole chunks. One idea per chunk keeps the match clean.', { w: 135, state: 'accent', title: 'Why it matters' })),
        { c1: 'success', c2: 'success', c3: 'success', c4: 'success', src: 'dim' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [1, 2, 3, 4] },
    },
    {
      id: 'kc-9',
      beat: 'case',
      label: 'Tables break across cuts',
      description:
        'Blind windows slice a pricing table in half, and neither half answers anything. Structural blocks like tables and code need their own rules.',
      metrics: { toolCalls: '12 chunks', context: 'broken table', cost: '12 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc1, kc2, kc3, kc4, ktb, kes1, kes2, kes3, kes4, note('n9', 615, 200, 'A table cut between rows 3 and 4 is useless in both chunks.', { w: 135, state: 'error', title: 'Special cases' })),
        { tb: 'error', split: 'error' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [16] },
    },
    {
      id: 'kc-10',
      beat: 'case',
      label: 'Too small floods the context',
      description:
        'Back to 38-character shards: eight of them fill the k-slots with fragments. Small chunks spend the context budget on nothing.',
      metrics: { toolCalls: '8 chunks', context: '8 × 38 ch', cost: '380 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, ktb, kes1, kes2, kes3, kes4, badge(kc1, 'c1', '38 ch'), badge(kc2, 'c2', '38 ch'), badge(kc3, 'c3', '38 ch'), badge(kc4, 'c4', '38 ch'), note('n10', 615, 200, 'Eight shards retrieved, zero answers assembled.', { w: 135, state: 'error', title: 'Flooded' })),
        { c1: 'error', c2: 'error', c3: 'error', c4: 'error', tb: 'dim' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [27, 28] },
    },
    {
      id: 'kc-11',
      beat: 'insight',
      label: 'Size is a measured dial',
      description:
        'Start around 300-500 tokens with 10-20 percent overlap — then let hit-rate@k on a test set tell you, not intuition. Chapter 4 builds that test.',
      metrics: { toolCalls: '12 chunks', context: '1 section', cost: '12 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc1, kc2, kc3, kc4, kmore, kes1, kes2, kes3, kes4, note('n11', 615, 200, 'The right size is measured, not guessed. The eval loop decides.', { w: 135, state: 'accent', title: 'Tuning' })),
        { c1: 'accent', c2: 'accent', c3: 'accent', c4: 'accent' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [6] },
    },
    {
      id: 'kc-12',
      beat: 'recap',
      label: 'Chunk for the question',
      description:
        'Chunk the way the reader will ask: one idea per chunk, boundaries at headings and paragraphs, overlap across every cut, and an address on each piece.',
      metrics: { toolCalls: '12 chunks', context: '1 section', cost: '12 vectors' },
      scene: withStates(
        scene(ksrc, ksplit, ksrcEdge, kc1, kc2, kc3, kc4, kmore, kes1, kes2, kes3, kes4, kheads, note('r1', 300, 380, 'One idea per chunk.', { w: 180, title: '1' }), note('r2', 615, 60, 'Respect heading boundaries.', { w: 135, title: '2' }), note('r3', 615, 140, 'Overlap every cut; address every chunk.', { w: 135, title: '3' })),
        { c1: 'success', c2: 'success', c3: 'success', c4: 'success', heads: 'success' },
      ),
      codeRef: { file: 'chunker.py', highlightLines: [6, 22, 23] },
    },
  ],
};

/* ── s-chk-2: Embedding your corpus ────────────────────────────────────── */

const TOY_VECTORS = `# toy_vectors.py -- cosine ranking, small enough to read at a glance.
# Real embeddings carry 768-3072 dimensions from a model; the
# arithmetic here is identical, just shorter.

import math

DOCS = {
    "c1": [0.9, 0.1, 0.0],   # "the refund window is 30 days"
    "c2": [0.6, 0.4, 0.1],   # "refunds go to the original card"
    "c3": [0.0, 0.9, 0.2],   # "office hours are nine to five"
}
QUERY = [0.85, 0.15, 0.05]   # "how do I get my money back?"


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def top_k(query, docs, k=2):
    ranked = sorted(docs.items(), key=lambda kv: -cosine(query, kv[1]))
    return ranked[:k]


for cid, vec in top_k(QUERY, DOCS):
    print(f"{cid}  {cosine(QUERY, vec):.3f}")
`;

const ec1 = node('pill', 'c1', 40, 50, 'chunk c1', { w: 120, sublabel: 'refund window' });
const ec2 = node('pill', 'c2', 40, 120, 'chunk c2', { w: 120, sublabel: 'refund card' });
const ec3 = node('pill', 'c3', 40, 190, 'chunk c3', { w: 120, sublabel: 'office hours' });
const eemb = node('pill', 'emb', 260, 115, 'embedder', { w: 120, sublabel: 'text -> vector' });
const evdb = node('db', 'vdb', 450, 105, 'vector index', { badge: '0' });
const ee1 = edge('e-1', 'c1', 'emb', { label: '' });
const ee2 = edge('e-2', 'c2', 'emb', { label: '' });
const ee3 = edge('e-3', 'c3', 'emb', { label: '' });
const ee4 = edge('e-4', 'emb', 'vdb', { label: 'vectors' });
const eq = node('pill', 'q', 40, 300, 'query', { w: 120, sublabel: 'money back?' });
const eres = node('list', 'res', 450, 290, 'results', { w: 150, badge: '-' });
const ee5 = edge('e-5', 'q', 'emb', { label: 'same model', curve: 0.2 });
const ee6 = edge('e-6', 'vdb', 'res', { label: 'rank' });

const embeddingLesson: Lesson = {
  id: 's-chk-2',
  title: 'Embedding your corpus',
  minutes: 6,
  summary:
    'Embedding turns text into vectors so search ranks meaning instead of spelling — one embedder for both sides, re-embedded when text changes.',
  code: [{ file: 'toy_vectors.py', lang: 'python', source: TOY_VECTORS }],
  sources: [
    { title: 'pgvector — open-source vector similarity search for Postgres', url: 'https://github.com/pgvector/pgvector' },
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
  ],
  metricLabels: { turn: null, toolCalls: 'Vectors', context: null, cost: 'Embed cost' },
  steps: [
    {
      id: 'ke-1',
      beat: 'problem',
      label: 'Keywords miss meaning',
      description:
        'Search for "money back" and the chunk that says "refund window" never matches. Spelling is not meaning, and users do not know your vocabulary.',
      metrics: { toolCalls: '0', cost: '0 hits' },
      scene: withStates(
        scene(eq, eres, note('n1', 260, 380, 'The right chunk exists. Keyword search cannot see it.', { w: 180, state: 'error', title: 'Zero hits' })),
        { q: 'accent', res: 'error' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [7, 8, 9, 10, 11, 12] },
    },
    {
      id: 'ke-2',
      beat: 'technique',
      label: 'Text becomes geometry',
      description:
        'The embedder maps each chunk to a vector of numbers. Similar meanings end up pointing in similar directions — geometry instead of spelling.',
      metrics: { toolCalls: '1', cost: '$0.0001' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, token('t-v1', 'c1', { on: 'e-1', t: 0.5 }, { state: 'accent' }), note('n2', 610, 60, 'One chunk in, one vector out. Direction encodes meaning.', { w: 140, state: 'accent', title: 'The map' })),
        { c1: 'active', emb: 'accent', 'e-1': 'active' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [15, 16, 17, 18, 19] },
    },
    {
      id: 'ke-3',
      beat: 'technique',
      label: 'Embed the whole corpus',
      description:
        'One pass at ingest time: every chunk gets a vector before any user arrives. This is offline work — it does not happen per question.',
      metrics: { toolCalls: '3', cost: '$0.0004' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, badge(evdb, 'vdb', '3'), note('n3', 610, 60, 'Done once per chunk, at indexing time. Not per query.', { w: 140, state: 'accent', title: 'Ingest' })),
        { c1: 'success', c2: 'success', c3: 'success', emb: 'active', vdb: 'accent', 'e-4': 'active' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [7, 8, 9, 10, 11] },
    },
    {
      id: 'ke-4',
      beat: 'technique',
      label: 'Similarity is an angle',
      description:
        'Cosine similarity compares directions, not lengths. The two refund chunks point nearly the same way; office hours points somewhere else entirely.',
      metrics: { toolCalls: '3', cost: '$0.0004' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, note('n4', 610, 240, 'c1 and c2 agree in direction. c3 is a different part of the space.', { w: 140, state: 'accent', title: 'Cosine' })),
        { vdb: 'active', c1: 'accent', c2: 'accent', c3: 'dim' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [16, 19] },
    },
    {
      id: 'ke-5',
      beat: 'technique',
      label: 'The query takes the same trip',
      description:
        'At request time the question is embedded too — with the same model. A different model puts the query in a different space, and the scores are noise.',
      metrics: { toolCalls: '4', cost: '$0.0005' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, token('t-qv', 'q vector', { on: 'e-5', t: 0.5 }, { state: 'accent' }), note('n5', 610, 240, 'Same embedder, both sides. Write it on the index manifest.', { w: 140, state: 'accent', title: 'One model' })),
        { q: 'active', emb: 'active', 'e-5': 'active' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [12, 22, 23, 24] },
    },
    {
      id: 'ke-6',
      beat: 'technique',
      label: 'Rank, then keep top-k',
      description:
        'Compare the query vector to every chunk vector, sort by cosine, keep the closest k. That is vector search in one sentence.',
      metrics: { toolCalls: '4', cost: '$0.0005' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, ee5, ee6, badge(eres, 'res', 'top 2'), token('t-rk', '0.91', { on: 'e-6', t: 0.5 }, { state: 'success' }), note('n6', 610, 240, 'c1 scores 0.91, c3 scores 0.12. Only the top k go onward.', { w: 140, state: 'success', title: 'Top-k' })),
        { vdb: 'active', 'e-6': 'active', res: 'success' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [22, 23, 24] },
    },
    {
      id: 'ke-7',
      beat: 'insight',
      label: 'Meaning beats spelling',
      description:
        '"Money back" matched "refund" because the directions aligned. You traded exact matching for recall of meaning — the whole point of embeddings.',
      metrics: { toolCalls: '4', cost: '$0.0005' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, note('n7', 610, 240, 'The query never contained the word "refund". It matched anyway.', { w: 140, state: 'accent', title: 'The win' })),
        { q: 'success', res: 'success', c1: 'success' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [12, 27, 28] },
    },
    {
      id: 'ke-8',
      beat: 'case',
      label: 'Two models do not mix',
      description:
        'Embed the query with a different model and every score collapses to noise. One embedder everywhere — and its name belongs in the index manifest.',
      metrics: { toolCalls: '4', cost: '$ wasted' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, ee5, ee6, badge(eres, 'res', '0.21 0.19'), note('n8', 610, 240, 'Scores flat and meaningless: the spaces do not line up.', { w: 140, state: 'error', title: 'Mismatch' })),
        { emb: 'error', res: 'error', q: 'error' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [19] },
    },
    {
      id: 'ke-9',
      beat: 'case',
      label: 'Vectors go stale',
      description:
        'Edit the chunk text and the stored vector still describes the old version. Embeddings are a snapshot — re-embed when the text changes.',
      metrics: { toolCalls: '3', cost: '$0.0001' },
      scene: withStates(
        scene(ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, badge(ec1, 'c1', 'edited'), note('n9', 610, 60, 'The vector in the index describes last week\'s text.', { w: 140, state: 'error', title: 'Stale' })),
        { c1: 'error', vdb: 'error' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'ke-10',
      beat: 'insight',
      label: 'The index is a build artifact',
      description:
        'Vectors are a projection of the corpus at embed time. Treat re-embedding like a build step with a manifest — not a nightly afterthought.',
      metrics: { toolCalls: '3', cost: '$0.0005' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, note('n10', 610, 60, 'Index = corpus transformed at time T. Own the rebuild.', { w: 140, state: 'accent', title: 'Manifest' })),
        { vdb: 'accent', emb: 'accent' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [22, 23, 24] },
    },
    {
      id: 'ke-11',
      beat: 'recap',
      label: 'Two rules before scale',
      description:
        'One embedder on both sides of every comparison, and re-embed whenever the text changes. Get those right before touching chunk sizes or k.',
      metrics: { toolCalls: '4', cost: '$0.0005' },
      scene: withStates(
        scene(ec1, ec2, ec3, eemb, evdb, ee1, ee2, ee3, ee4, eq, eres, ee5, ee6, note('r1', 610, 60, 'Same model, query and chunks.', { w: 140, title: '1' }), note('r2', 610, 140, 'Re-embed when text changes.', { w: 140, title: '2' }), note('r3', 260, 380, 'Meaning is searchable geometry.', { w: 180, title: '3' })),
        { vdb: 'success', res: 'success', q: 'success', emb: 'success' },
      ),
      codeRef: { file: 'toy_vectors.py', highlightLines: [12, 19, 24] },
    },
  ],
};

/* ── s-chk-3: Metadata & filtered search ───────────────────────────────── */

const FILTERED_SEARCH = `# filtered_search.py -- filter FIRST, then rank. Search-then-filter
# can rank a chunk the user must never see; filter-then-search
# makes the leak structurally impossible.

CORPUS = [
    {"id": "c1", "team": "support", "score": 0.91},
    {"id": "c2", "team": "support", "score": 0.83},
    {"id": "c3", "team": "legal",   "score": 0.95},  # top score -- forbidden
    {"id": "c4", "team": "support", "score": 0.72},
]

def visible(user_team):
    """The ACL cut happens before any ranking happens."""
    return [c for c in CORPUS if c["team"] == user_team]

def filtered_top_k(user_team, k=2):
    pool = sorted(visible(user_team), key=lambda c: -c["score"])
    return pool[:k]

for c in filtered_top_k("support"):
    print(c["id"], c["team"], c["score"])
`;

const mq = node('pill', 'q', 30, 120, 'query', { w: 110, sublabel: 'support user' });
const mfilt = node('diamond', 'filt', 230, 105, 'allowed?', { w: 110, h: 80 });
const mvdb = node('db', 'vdb', 420, 100, 'vector index', { badge: '4 chunks' });
const mres = node('list', 'res', 600, 95, 'results', { w: 140 });
const mmeta = node('list', 'meta', 230, 270, 'metadata', { w: 140, h: 80, sublabel: 'team · type · date' });
const mghost = node('pill', 'ghost', 600, 220, 'legal memo', { w: 110, sublabel: 'team: legal' });
const mqf = edge('e-qf', 'q', 'filt', { label: 'who asks?' });
const mfv = edge('e-fv', 'filt', 'vdb', { label: 'filter first' });
const mvr = edge('e-vr', 'vdb', 'res', { label: 'rank' });
const mqm = edge('e-qm', 'q', 'meta', { label: 'fields', dashed: true, curve: 0.3 });
const mqg = edge('e-qg', 'vdb', 'ghost', { label: 'leak', dashed: true });
const mzone = zone('z-vis', 570, 60, 180, 140, 'VISIBLE TO USER');

const metadataLesson: Lesson = {
  id: 's-chk-3',
  title: 'Metadata & filtered search',
  minutes: 5,
  summary:
    'Chunks carry metadata so the query can be filtered before ranking: permissions and freshness are retrieval decisions, not post-hoc checks.',
  code: [{ file: 'filtered_search.py', lang: 'python', source: FILTERED_SEARCH }],
  sources: [
    { title: 'OpenAI: File search tool', url: 'https://platform.openai.com/docs/assistants/tools/file-search' },
    { title: 'pgvector — open-source vector similarity search for Postgres', url: 'https://github.com/pgvector/pgvector' },
  ],
  metricLabels: { turn: null, toolCalls: 'Candidates', context: 'Filters on', cost: 'p95 latency' },
  steps: [
    {
      id: 'km-1',
      beat: 'problem',
      label: 'Search ignores permissions',
      description:
        'The top match for this query is legal\'s private memo. Vector search ranks everything it holds — it has no idea who is asking.',
      metrics: { toolCalls: '4', context: 'Filters on: 0', cost: 'p95 0.9s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mres, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, note('n1', 380, 230, 'Score 0.95, team "legal", user from support. Ranked first anyway.', { w: 180, state: 'error', title: 'Leak' })),
        { vdb: 'accent', res: 'error', ghost: 'error', 'e-qg': 'error' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [5, 6, 7, 8, 9, 10] },
    },
    {
      id: 'km-2',
      beat: 'technique',
      label: 'Chunks carry metadata',
      description:
        'Each chunk stores team, document type and date alongside its vector. Metadata is the handle you filter on — and the ACL you control.',
      metrics: { toolCalls: '4', context: 'Filters on: 1', cost: 'p95 0.9s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mres, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, note('n2', 380, 230, 'The vector is the meaning; the metadata is the permission.', { w: 180, state: 'accent', title: 'Two layers' })),
        { meta: 'accent', 'e-qm': 'active' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [6, 7, 8, 9] },
    },
    {
      id: 'km-3',
      beat: 'technique',
      label: 'Filter before ranking',
      description:
        'The query passes a filter first: only chunks this user may see become candidates. Everything else never enters the comparison.',
      metrics: { toolCalls: '3', context: 'Filters on: team', cost: 'p95 0.8s' },
      scene: withStates(
        scene(mq, mfilt, mres, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, badge(mvdb, 'vdb', '3 cand'), note('n3', 380, 230, 'team = "support" cuts the candidate set before any ranking.', { w: 180, state: 'accent', title: 'Pre-filter' })),
        { q: 'active', filt: 'accent', 'e-qf': 'active', 'e-fv': 'active' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [13, 14] },
    },
    {
      id: 'km-4',
      beat: 'technique',
      label: 'Search inside the zone',
      description:
        'The zone shows everything this user may see. A leak is now structurally impossible — not just unlikely — because forbidden chunks are not candidates.',
      metrics: { toolCalls: '3', context: 'Filters on: team', cost: 'p95 0.8s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, mzone, badge(mres, 'res', 'top 2'), note('n4', 380, 230, 'The legal memo never became a candidate. Nothing to un-leak.', { w: 180, state: 'success', title: 'Scoped' })),
        { 'z-vis': 'accent', res: 'success', ghost: 'dim' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [16, 17, 18] },
    },
    {
      id: 'km-5',
      beat: 'technique',
      label: 'Filter on freshness too',
      description:
        'A date filter keeps superseded pages out of the candidate set. "Latest" is a metadata question, not a model question.',
      metrics: { toolCalls: '2', context: 'Filters on: team+date', cost: 'p95 0.7s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mghost, mqf, mfv, mvr, mqm, mqg, mzone, badge(mmeta, 'meta', '+date'), badge(mres, 'res', 'top 2'), note('n5', 380, 230, 'doc_date >= policy v2 date. Old pages stop ranking.', { w: 180, state: 'accent', title: 'Freshness' })),
        { meta: 'active', filt: 'accent', vdb: 'active' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [14, 17] },
    },
    {
      id: 'km-6',
      beat: 'technique',
      label: 'Scoped results, cited',
      description:
        'Every result carries its doc id and team. Citations inherit the permission — a user can only be shown what they were allowed to retrieve.',
      metrics: { toolCalls: '2', context: 'Filters on: team+date', cost: 'p95 0.7s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, mzone, badge(mres, 'res', '2 · support'), note('n6', 380, 230, 'The citation trail inherits the scope. Auditors will ask.', { w: 180, state: 'success', title: 'Auditable' })),
        { res: 'success', vdb: 'success' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [20, 21] },
    },
    {
      id: 'km-7',
      beat: 'insight',
      label: 'The filter is part of retrieval',
      description:
        'Same query, different user, different answer. Filtering after ranking is already too late — the forbidden chunk already won the comparison.',
      metrics: { toolCalls: '2', context: 'Filters on: team+date', cost: 'p95 0.7s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mres, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, mzone, note('n7', 380, 230, 'Permission is a property of the search, not a check on the output.', { w: 180, state: 'accent', title: 'Order matters' })),
        { filt: 'accent', res: 'success', ghost: 'dim' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'km-8',
      beat: 'case',
      label: 'Over-filtering empties it',
      description:
        'Team AND type AND date AND version — four filters and nothing survives. Widen the filter once before telling the user there is no answer.',
      metrics: { toolCalls: '0', context: 'Filters on: 4', cost: 'p95 0.4s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, mzone, badge(mres, 'res', '0 results'), note('n8', 380, 230, 'Empty is a worse answer than partial. Relax one filter and retry.', { w: 180, state: 'error', title: 'Over-filtered' })),
        { filt: 'error', res: 'error', vdb: 'error' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [17, 18] },
    },
    {
      id: 'km-9',
      beat: 'case',
      label: 'Stale metadata lies',
      description:
        'After a re-org nobody updated the team field, and the filter now hides the one correct chunk. Metadata needs the same hygiene as the text.',
      metrics: { toolCalls: '0', context: 'Filters on: team', cost: 'p95 0.4s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mres, mghost, mqf, mfv, mvr, mqm, mqg, mzone, badge(mmeta, 'meta', 'stale'), note('n9', 380, 230, 'The chunk moved teams; its metadata did not. Re-indexing must carry metadata too.', { w: 180, state: 'error', title: 'Drift' })),
        { meta: 'error', res: 'error' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [7, 8] },
    },
    {
      id: 'km-10',
      beat: 'recap',
      label: 'Scope, then search',
      description:
        'Store who may see each chunk, filter before ranking, and widen the filter before giving up. Permissions live in the retrieval call, not the review queue.',
      metrics: { toolCalls: '2', context: 'Filters on: team+date', cost: 'p95 0.7s' },
      scene: withStates(
        scene(mq, mfilt, mvdb, mres, mghost, mqf, mfv, mvr, mqm, mqg, mmeta, mzone, note('r1', 60, 200, 'Store who may see it.', { w: 150, title: '1' }), note('r2', 380, 320, 'Filter before ranking.', { w: 180, title: '2' }), note('r3', 60, 320, 'Widen before empty.', { w: 150, title: '3' })),
        { filt: 'success', res: 'success', meta: 'success', ghost: 'dim' },
      ),
      codeRef: { file: 'filtered_search.py', highlightLines: [13, 14, 17] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-chunk',
  title: 'Chunking & Embedding',
  blurb: 'Cut documents into retrievable units and turn text into geometry that search can rank.',
  lessons: [chunkingLesson, embeddingLesson, metadataLesson],
};
