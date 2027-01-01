/**
 * Practice data module for rag-grounding: use cases, quiz, incident
 * drills, glossary, projects, current notes — plus one extra slider lab
 * (rerank funnel) and one extra in-browser exercise (citation checks)
 * merged alongside the shared registries.
 */
import type { Exercise } from '../../exercises';
import type { Lab } from '../../labs';

/* ── uses ──────────────────────────────────────────────────────────────── */

export const uses: string[] = [
  'Support desk: draft a reply from the current refund policy and cite the exact page',
  'HR: answer handbook questions from the latest version, not the model\'s training memory',
  'Legal: surface matching contract clauses with paragraph-level citations for review',
  'Internal search: find the right runbook when the query uses different words than the doc',
  'Developer tools: ground a coding assistant in the team\'s own component library',
  'Clinical operations: pull protocol text for draft summaries a specialist then approves',
  'E-commerce: answer order-status questions from live order records, not stale training text',
  'Sales enablement: fetch this week\'s pricing sheet before every drafted proposal',
  'Compliance: prove every chatbot claim traces to an approved, dated document',
  'Knowledge teams: keep an assistant current by re-indexing docs instead of retraining',
  'On-call: search incident postmortems by symptom description, not exact keyword',
  'Finance: scope retrieval so regional teams only ever see their own reporting rules',
];

/* ── quiz ──────────────────────────────────────────────────────────────── */

export const quiz: string[] = [
  'Why do models answer questions about events after their cutoff?|Fluency continues even where knowledge ends|The event was in training|The tokenizer fills the gap',
  'What does grounding change?|The model reads sources placed in the prompt|The model gets retrained|The model gains new parameters',
  'Why should chunks overlap?|A fact cut by a boundary survives in both neighbors|To compress the index|To double the chunk count',
  'Where is the best place to cut chunks when a doc has structure?|At headings and paragraph boundaries|Every 10 characters|Random offsets',
  'What must match between query and chunks?|The embedding model|The text length|The document author',
  'What does cosine similarity compare?|The direction of two vectors|The number of words|The file dates',
  'When should permission filtering happen?|Before ranking|After the answer is shown|Only during audits',
  'What does k control in retrieval?|How many chunks enter the context|The model temperature|The chunk size',
  'What does a reranker do?|Rescores a candidate shortlist for relevance|Replaces the embedder|Stores new vectors',
  'Why rerank 50 candidates instead of the whole index?|Scoring query-chunk pairs is expensive|ANN cannot rank at all|Chunks would overflow',
  'What makes a citation trustworthy?|The cited claim appears in the cited chunk|A bracket number is present|The model sounded confident',
  'What is hit-rate@k?|The share of tests where the expected chunk appears in the top k|Model accuracy on trivia|Index size divided by corpus size',
  'Why evaluate retrieval without the LLM?|It is fast, free and deterministic|LLMs cannot read chunks|To skip testing entirely',
  'A document changed. What must follow?|Re-embed it and purge the old vector|Nothing, vectors adapt|A new model release',
  'What is corpus drift?|The index no longer matches the doc store|Vectors shrinking over time|Users changing topics',
  'Grounding in a stale document produces?|Confident wrong answers with citations|An automatic error|A noticeably longer answer',
];

/* ── challenges ────────────────────────────────────────────────────────── */

export const challenges: [string, string][] = [
  ['The bot cites a policy that was replaced two months ago', 'Add a manifest diff with re-embed and purge, then re-run the hit-rate suite before deploy.'],
  ['The right answer never appears even though the doc exists', 'Check chunk boundaries: the fact is probably split across a cut. Add overlap or split at headings.'],
  ['Users in one region see another region\'s private policy pages', 'Filter on team metadata before ranking, not after — the leak lives in the candidate set.'],
  ['Latency doubled after adding the reranker', 'Rerank a shortlist of ~50, not the whole index — or drop the stage until hit-rate justifies it.'],
  ['Answers contradict each other between Monday and Friday', 'Track index lag: embed on write and alert when doc count and index count diverge.'],
  ['An answer cites [4] but only three chunks were retrieved', 'Verify citation numbers against the retrieved set, and the span, before rendering anything.'],
];

/* ── glossary ──────────────────────────────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Knowledge cutoff', 'The date after which nothing entered the model\'s weights'],
  ['Grounding', 'Supplying source text in the prompt so the model reads instead of recalls'],
  ['Chunk', 'A retrieval-sized piece of a document stored with its metadata'],
  ['Overlap', 'Shared text between adjacent chunks so cuts do not destroy facts'],
  ['Embedding', 'A vector representation of text where similar meanings point similar ways'],
  ['Cosine similarity', 'Direction-based score between two vectors; the core ranking primitive'],
  ['Top-k', 'The number of highest-scoring chunks passed into the context window'],
  ['Metadata filter', 'Team, type or date condition applied to candidates before ranking'],
  ['Reranker', 'A second-stage model that rescores a candidate shortlist for relevance'],
  ['Citation', 'A [n] marker in the answer that resolves to a retrieved chunk'],
  ['Hit-rate@k', 'The fraction of test queries where the expected chunk appears in the top k'],
  ['Corpus drift', 'The gap between the live document store and what the index describes'],
];

/* ── project / builder / stretch ───────────────────────────────────────── */

export const project: string[] = [
  'Build a cited FAQ bot for one documentation folder',
  'Chunk the folder with heading-aware splitting and 80 characters of overlap',
  'Embed the chunks and index them, storing doc id, heading and team per chunk',
  'Write 15 test questions, each labeled with the chunk that must be retrieved',
  'Assemble grounded prompts with [n] citations, verify every citation, and publish hit-rate@5',
];

export const builder: string[] = [
  'Add filtered search: team metadata with filter-before-ranking',
  'Add a reranker stage over a 50-candidate shortlist and measure the latency it costs',
  'Run hit-rate@k and MRR in CI on every commit, with a blocking threshold',
  'Add a manifest-based re-index job for changed and deleted documents',
  'Alert when doc count and index count diverge',
];

export const stretch: string[] = [
  'Support two embedder versions side by side behind a manifest',
  'Ship per-user permission zones with an audit log of every retrieval',
  'Grow the test set automatically from real production queries each week',
  'Measure and bound p95 latency across retrieve, rerank and generate separately',
  'Build a drift dashboard: stale vectors, ghost docs and eval trend on one screen',
];

/* ── current ───────────────────────────────────────────────────────────── */

export const current: [string, string, string, string][] = [
  [
    'RAG is a shape, not a product',
    'The Lewis et al. paper framed generation as two steps: retrieve, then read. Modern assistants keep that shape — chunk size, k and reranking are where implementations actually differ.',
    'Retrieval-Augmented Generation paper (Lewis et al.)',
    'https://arxiv.org/abs/2005.11401',
  ],
  [
    'Rerank quality beats index size',
    'Cohere\'s rerank guide documents the two-stage pattern: a fast retriever proposes candidates, a cross-encoder rescores them. Teams report better answers from 50 well-reranked candidates than from 10 raw nearest neighbors.',
    'Cohere: Rerank guide',
    'https://docs.cohere.com/docs/rerank-guide',
  ],
  [
    'Production RAG is an operations problem',
    'LlamaIndex\'s production guidance centers on ingestion quality, metadata and evaluation loops — the failures are operational (stale indexes, unmonitored drift), not architectural.',
    'LlamaIndex: Production RAG practices',
    'https://docs.llamaindex.ai/en/stable/optimizing/production_rag/',
  ],
];

/* ── extra lab: rerank funnel (beyond the shared "Chunk count") ────────── */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export const labs: Lab[] = [
  {
    title: 'Rerank funnel',
    inputs: [
      ['Corpus size', 50, 5000, 400, 50],
      ['Candidates retrieved', 5, 100, 30, 5],
      ['Keep top-k', 1, 20, 5, 1],
      ['Rerank correction', 0, 90, 60, 10],
    ],
    run: ([c = 400, n = 30, k = 5, lift = 60]) => {
      // 20 test questions; the right chunk's ANN rank follows a
      // deterministic curve: most rank decently, a few are buried.
      const ranks = range(20).map((i) => Math.round(((i * i) / 361) * (c - 1)) + 1);
      const base = ranks.filter((r) => r <= k).length;
      // the reranker can only lift what stage 1 surfaced (the ceiling)
      const lifted = ranks
        .filter((r) => r <= n)
        .map((r) => Math.max(1, Math.round(r * (1 - lift / 100))))
        .filter((r) => r <= k).length;
      const lost = ranks.filter((r) => r > n).length;
      let verdict = 'The funnel only lifts candidates that reached it — raising correction cannot cross the cliff at n.';
      if (lift <= 10) verdict = 'With no correction, reranking reorders almost nothing: you pay the latency for a coin flip.';
      else if (n <= k) verdict = 'Candidates n is not above k, so the reranker reorders nothing that matters.';
      else if (lost >= 10) verdict = 'Half the test questions never reach the reranker: widen candidates or fix chunking first.';
      else if (lifted > base) verdict = 'The funnel is earning its latency: hard questions now land inside top-k.';
      return {
        rows: [
          ['Hit rate, similarity only', +((100 * base) / 20).toFixed(0), '%'],
          ['Hit rate, with rerank', +((100 * lifted) / 20).toFixed(0), '%'],
          ['Right chunk never retrieved', lost],
          ['Pairs scored per query', n],
          ['Added rerank latency', n * 6, 'ms'],
        ],
        note: verdict,
      };
    },
  },
];

/* ── extra exercise: citation-id verification ──────────────────────────── */

export const exercises: Exercise[] = [
  ex_citations(),
];

function ex_citations(): Exercise {
  return {
    task: 'Return the citation numbers in the answer that do NOT exist in a context of n chunks (1..n), ascending, no duplicates.',
    starter: 'function badCitations(answer, n) {\n  // your code here\n}',
    solution:
      'function badCitations(answer, n) {\n' +
      '  const nums = [...answer.matchAll(/\\[(\\d+)\\]/g)].map((m) => Number(m[1]));\n' +
      '  return [...new Set(nums)].filter((x) => x < 1 || x > n).sort((a, b) => a - b);\n' +
      '}',
    tests: [
      ['badCitations("see [1] and [3]", 2)', [3]],
      ['badCitations("x [2] y [2] z", 3)', []],
      ['badCitations("no cites at all", 2)', []],
      ['badCitations("[4] and [0] and [4]", 3)', [0, 4]],
    ],
  };
}
