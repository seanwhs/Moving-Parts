/**
 * Practice data for "Inside the Model: Tokens & Attention".
 * The integrator merges these exports into the shared registries
 * (extras.ts, practice.ts, more.ts, current.ts, labs.ts, exercises.ts).
 */
import type { Exercise } from '../../exercises';
import type { Lab } from '../../labs';

/* ── use cases: who runs into this material, doing what ─────────────────── */

export const uses: string[] = [
  'Support desk: draft replies grounded in past tickets found by embedding search',
  'Cost owners: forecast a feature\'s token spend before shipping it to production',
  'Localization teams: budget for scripts that tokenize into far more pieces than English',
  'Data extraction: pull invoice fields deterministically with near-zero temperature',
  'RAG builders: chunk, embed and index documents so retrieval finds the right passage',
  'Search teams: replace keyword-only matching with cosine similarity over ticket vectors',
  'Prompt designers: place critical constraints where attention will not dilute them',
  'Evaluators: write needle-in-a-haystack tests that measure long-context recall honestly',
  'Agent authors: cap turns and penalize repeats so tool loops cannot doom themselves',
  'Platform teams: pick ANN index parameters by measuring recall and latency on real queries',
  'Analysts: explain why the same conversation costs different amounts in different languages',
  'Model integrators: check tokenizer compatibility before switching providers or models',
];

/* ── quiz: question|correct|wrong|wrong ──────────────────────────────────── */

export const quiz: string[] = [
  'What does the model actually read?|Token ids|Raw letters|Spoken audio',
  'How does BPE build its vocabulary?|Merging the most frequent adjacent pair, repeatedly|Sorting every word alphabetically|Hashing words to fixed ids',
  'Why is counting the letters of "strawberry" hard for a model?|It sees chunks with ids, never the letters|The word is too long for the window|Models cannot process English',
  'What does a bigger vocabulary mainly cost?|A larger embedding table and output softmax|Slower GPUs|More training data',
  'What does a token id look up?|A learned vector in the embedding table|The next word in the sentence|A dictionary definition',
  'What does cosine similarity measure?|The angle between two vectors|The byte distance between words|How many tokens two texts share',
  'Why divide a dot product by both lengths?|So vector length stops inflating the score|To compress storage|To speed up tokenization',
  'What does an approximate (ANN) index trade away?|A little recall|Spelling accuracy|The vocabulary size',
  'In attention, what does a query vector do?|Asks what this token is looking for|Stores the final answer|Tokenizes the input',
  'What turns attention scores into weights?|Softmax|BPE|A hash table',
  'Why does long context blur answers?|Weights split across more competing keys|The model gets slower hardware|Old tokens expire from the window',
  'Why does attention need position information?|It treats input as an unordered set|To shrink the vocabulary|To reduce API cost',
  'What does low temperature do to the odds?|Sharpens them toward the top token|Flattens them evenly|Adds more candidates',
  'What does top-p keep?|The smallest set whose probabilities reach p|Exactly p tokens|The p least likely tokens',
  'Why do models repeat themselves?|Generated tokens feed back in and reinforce the pattern|The API connection is unstable|The context window is too small',
  'What reliably counts characters in a string?|A tool or code execution|A higher temperature|A longer context window',
];

/* ── challenges: incident-style drill pairs [symptom, smallest safe fix] ─── */

export const challenges: [string, string][] = [
  [
    'The invoice extractor returns a different currency field on every run',
    'Drop the temperature toward 0, validate output against a schema, and retry only on invalid output -- not on every call.',
  ],
  [
    'A chat reply degenerates into the same sentence over and over',
    'Add a stop sequence and a gentle frequency penalty, and cap max_tokens; check the stop_reason to confirm the loop actually ended.',
  ],
  [
    'Support search returns related but wrong tickets',
    'Confirm queries and corpus use the same embedding model, then measure recall@k on labeled queries before touching chunk size or index parameters.',
  ],
  [
    'Semantic search was instant in staging, times out at ten million records',
    'Exact scan is O(n): move to an ANN index (pgvector hnsw), accept the measured recall trade, and set a latency budget per query.',
  ],
  [
    'The monthly token bill doubled after a "small" prompt change',
    'Count tokens on real samples -- including history, tools and formatting. Token counts are tokenizer-specific, so estimate from ids, never from characters.',
  ],
  [
    'Summaries of long contracts keep missing a clause buried in the middle',
    'Retrieve the relevant sections instead of pasting whole documents, restate critical facts at the end, and retest with the clause at different positions.',
  ],
];

/* ── glossary: 12 course-specific terms ──────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Token', 'A chunk of text with an id -- the model\'s unit of input, output and billing'],
  ['BPE', 'Byte pair encoding: learn a vocabulary by repeatedly merging the most frequent adjacent pair'],
  ['Vocabulary', 'The fixed set of ids a tokenizer can emit: 256 bytes plus learned merges'],
  ['Embedding', 'The learned vector a token id looks up in the model\'s table'],
  ['Cosine similarity', 'Dot product divided by both lengths: a direction score from -1 to 1'],
  ['ANN index', 'Approximate nearest-neighbor structure (e.g. HNSW) that trades a little recall for speed'],
  ['Query / key / value', 'Three learned projections: what a token asks, what it advertises, what it contributes'],
  ['Softmax', 'Turns raw scores into positive weights that sum to exactly 1'],
  ['Attention weight', 'How much of one token\'s value blends into another token\'s output'],
  ['Temperature', 'Divides logits before softmax: low sharpens the odds, high flattens them'],
  ['Top-p', 'Nucleus sampling: keep the smallest set reaching probability p, renormalize, sample inside it'],
  ['Autoregression', 'Each generated token joins the window and conditions the next prediction'],
];

/* ── projects: starter (goal, 4 steps, done-when), builder, stretch ──────── */

export const project: string[] = [
  'Build a BPE tokenizer and a token-cost model from scratch',
  'Implement the byte-pair merge loop from chapter 2 on a 50 KB text corpus',
  'Encode 20 real prompts and record token counts at three vocabulary sizes',
  'Compute embedding-table parameters for vocab sizes 8k, 50k and 200k',
  'Simulate attention dilution on your longest real prompt and record the weight left on key facts',
  'Done when: decoding your tokenizer\'s output restores the input exactly, and your cost note shows tokens per prompt per vocabulary size',
];

export const builder: string[] = [
  'Add sampling to your tokenizer playground',
  'Add temperature and top-p on top of your softmax',
  'Generate 200 continuations at three settings and log the repetition rate of each',
  'Add a frequency penalty and a stop sequence, then re-measure',
  'Done when: your results table shows which setting kills repetition loops without dulling the output',
];

export const stretch: string[] = [
  'Ship a mini vector search service',
  'Embed 5,000 chunks with any local embedding model',
  'Build an HNSW or IVF index and measure recall@10 against exact search',
  'Add metadata filters and rerank the top 20 candidates',
  'Done when: p95 latency is under 50 ms with recall at 95 percent or better on your own test queries',
];

/* ── current: dated research notes [headline, note, source, url] ─────────── */

export const current: [string, string, string, string][] = [
  [
    'Tokens, not characters, are the bill',
    'Checked January 2027: providers bill and enforce limits in tokens, and the count depends on the tokenizer -- non-English text, code and unusual punctuation can cost several times the same text in English. Count requests before sending them instead of estimating from characters.',
    'Anthropic docs: Token counting',
    'https://docs.claude.com/en/docs/build-with-claude/token-counting',
  ],
  [
    'Sampling knobs live outside the model',
    'Checked January 2027: the network itself ends at a softmax over logits; temperature, top-p and repetition penalties are post-processing applied by the serving stack. That is why defaults differ between providers and why the same prompt can behave differently across APIs -- set the sampling parameters explicitly.',
    'The Illustrated Transformer',
    'https://jalammar.github.io/illustrated-transformer/',
  ],
  [
    'Position information has moved on since 2017',
    'Checked January 2027: the original transformer added sinusoidal position vectors to token embeddings; most current open models instead rotate queries and keys by position (RoPE), which encodes relative distance and extends to longer contexts. The mechanism changed; the need it fills -- order-blind attention -- has not.',
    'Attention Is All You Need (Vaswani et al., 2017)',
    'https://arxiv.org/abs/1706.03762',
  ],
];

/* ── labs: one extra slider simulator (BPE growth vs novel-word tokens) ──── */

const LAB_CORPUS = 'the cat sat on the mat '.repeat(6);
const LAB_PROBE = 'catastrophe';

export const labs: Lab[] = [
  {
    title: 'BPE merge rounds',
    inputs: [['Merge rounds', 0, 40, 8, 1]],
    run: ([rounds = 0]) => {
      let ids = [...LAB_CORPUS].map((c) => c.charCodeAt(0));
      const merges: Array<[number, number]> = [];
      for (let r = 0; r < rounds; r++) {
        const counts = new Map<string, number>();
        for (let i = 0; i < ids.length - 1; i++) {
          const key = `${ids[i]},${ids[i + 1]}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        let best = '';
        let bestN = 0;
        for (const [key, n] of counts) if (n > bestN) { best = key; bestN = n; }
        if (!best || bestN < 2) break;
        const [a, b] = best.split(',').map(Number) as [number, number];
        const nid = 256 + r;
        merges.push([a, b]);
        const out: number[] = [];
        for (let i = 0; i < ids.length; i++) {
          if (i + 1 < ids.length && ids[i] === a && ids[i + 1] === b) { out.push(nid); i++; } else out.push(ids[i]!);
        }
        ids = out;
      }
      const probeTokens = (s: string) => {
        let v = [...s].map((c) => c.charCodeAt(0));
        merges.forEach(([a, b], r) => {
          const out: number[] = [];
          for (let i = 0; i < v.length; i++) {
            if (i + 1 < v.length && v[i] === a && v[i + 1] === b) { out.push(256 + r); i++; } else out.push(v[i]!);
          }
          v = out;
        });
        return v.length;
      };
      const vocab = 256 + merges.length;
      return {
        rows: [
          ['Corpus tokens', ids.length, 'tokens'],
          ['Novel word "catastrophe"', probeTokens(LAB_PROBE), 'tokens'],
          ['Vocabulary size', vocab, 'ids'],
          ['Embedding values', vocab * 768, 'numbers'],
        ],
        note: 'The corpus collapses fast, but the novel word barely moves: merges follow the training corpus, not language. Watch how many rounds pass before "catastrophe" gains a single merged chunk.',
      };
    },
  },
];

/* ── exercises: one extra browser kata (nucleus cutoff) ──────────────────── */

export const exercises: Exercise[] = [
  {
    task: 'Nucleus (top-p) cutoff: keep the smallest prefix of a sorted probability list whose sum reaches p, and return how many candidates that keeps.',
    starter: 'function topPCount(probs, p) {\n  // probs is sorted highest-first; keep taking tokens until the mass reaches p\n}',
    solution: 'function topPCount(probs, p) {\n  let total = 0, i = 0;\n  while (i < probs.length && total + 1e-9 < p) { total += probs[i]; i++; }\n  return i;\n}',
    tests: [
      ['topPCount([0.6, 0.3, 0.08, 0.02], 0.9)', 2],
      ['topPCount([0.5, 0.5], 0.9)', 2],
      ['topPCount([0.99, 0.006, 0.004], 0.9)', 1],
      ['topPCount([0.3, 0.3, 0.3], 0.95)', 3],
    ],
  },
];
