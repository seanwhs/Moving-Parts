/**
 * Chapter 1 — Tokenization. From bytes to ids: how text becomes the
 * model's alphabet, and what that alphabet costs.
 */
import { badge, edge, node, note, patch, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code files ─────────────────────────────────────────────────────────── */

const TOKENIZE_BASICS = `# tokenize_basics.py -- what the model actually receives
word = "strawberry"

tokens = ["straw", "berry"]        # illustrative split (one tokenizer of many)
ids = [131_772, 99_662]            # pretend vocabulary row numbers

print("what you sent :", word)
print("letters       :", list(word))
print("chunks        :", tokens)
print("model input   :", ids)        # ids only -- no letters, ever

# to count letters the model must spell its chunks back out from memory:
# it has seen "straw" and "berry" many times, but it never saw THIS word.
# recalling spelling from memory is where the miscounts come from.

# code sees the string, so counting is trivial:
print("r count (code):", word.count("r"))
`;

const BPE_MERGE = `# bpe_merge.py -- the merge loop behind every subword tokenizer
from collections import Counter

text = "low lower lowest"
ids = list(text.encode("utf-8"))     # step 0: every byte is its own token
vocab = {i: bytes([i]) for i in range(256)}
merges = {}                          # (left, right) -> new id, in learned order

for round_no in range(4):            # production tokenizers learn ~50k merges
    (a, b), n = Counter(zip(ids, ids[1:])).most_common(1)[0]
    new_id = 256 + round_no          # ids 0..255 are bytes; merges stack above
    vocab[new_id] = vocab[a] + vocab[b]
    merges[(a, b)] = new_id

    out, i = [], 0                   # one pass rewrites the whole sequence
    while i < len(ids):
        if i + 1 < len(ids) and ids[i] == a and ids[i + 1] == b:
            out.append(new_id)       # the pair fuses into one token
            i += 2
        else:
            out.append(ids[i])
            i += 1
    ids = out
    print(f"round {round_no + 1}: {vocab[new_id]!r} x{n} -> id {new_id} (len {len(ids)})")

print("final sequence:", ids)        # 16 bytes became 6 learned tokens

def encode(s):
    ids = list(s.encode("utf-8"))
    for (a, b), new_id in merges.items():    # replay merges in learned order
        out, i = [], 0
        while i < len(ids):
            if i + 1 < len(ids) and ids[i] == a and ids[i + 1] == b:
                out.append(new_id)
                i += 2
            else:
                out.append(ids[i])
                i += 1
        ids = out
    return ids

print("encode('slowest'):", encode("slowest"))    # s + low + e + s + t
`;

const VOCAB_MATH = `# vocab_math.py -- vocabulary size is a budget, not a default
D_MODEL = 768                     # vector width per token (illustrative model)

# (vocab size, avg tokens per English word): illustrative English prose
PROFILES = [(256, 4.1), (32_000, 1.5), (50_000, 1.3), (200_000, 1.2)]

print(f"{'vocab':>8} {'embed params':>14} {'tok/word':>9}")
for size, per_word in PROFILES:
    params = size * D_MODEL       # one vector per token in the table
    print(f"{size:>8,} {params:>14,} {per_word:>9.1f}")

# the hidden second cost: attention compares every token with every other
n = 256                           # tokens in one prompt
comparisons = n * n               # one attention matrix, per layer, per head
print(f"attention pairs at {n} tokens: {comparisons:,}")
`;

/* ── s-tok-1: Why 'strawberry' is hard to spell ─────────────────────────── */

const pmt = node('doc', 'prompt', 30, 140, 'strawberry', { w: 130, h: 96, sublabel: '10 letters' });
const tkz = node('pill', 'tokenizer', 240, 166, 'tokenizer', { w: 150, h: 44, sublabel: 'text → ids' });
const mdl = node('cloud', 'model', 480, 150, 'the model', { w: 140, h: 76, sublabel: 'sees ids' });
const ans = node('doc', 'answer', 680, 150, "3 r's?", { w: 60, h: 96 });
const vcb = node('list', 'vocab', 240, 300, 'vocabulary', { w: 170, h: 100, sublabel: 'chunk → id table' });
const idsDoc = node('doc', 'ids', 480, 300, '[314, 1027]', { w: 130, h: 96 });
const chk = node('doc', 'chunk', 30, 300, 'chunk 314', { w: 150, h: 96, sublabel: "'straw' → id" });
const tool = node('pill', 'tool', 30, 316, "word.count('r')", { w: 150, h: 44, sublabel: 'trivial for code' });
const ePm = edge('e-pm', 'prompt', 'model', { label: 'text in', dashed: true });
const ePt = edge('e-pt', 'prompt', 'tokenizer', { label: 'your text' });
const eTm = edge('e-tm', 'tokenizer', 'model', { label: 'ids' });
const eMa = edge('e-ma', 'model', 'answer', { label: 'next word' });
const eTv = edge('e-tv', 'tokenizer', 'vocab', { label: 'assign', dashed: true });
const eVm = edge('e-vm', 'vocab', 'model', { label: 'ids only' });

const tok1: Lesson = {
  id: 's-tok-1',
  title: "Why 'strawberry' is hard to spell",
  minutes: 5,
  summary:
    'The model never sees letters -- it sees token ids -- so counting the r\'s means recalling spelling from memory instead of reading it, which is exactly where miscounts come from.',
  code: [{ file: 'tokenize_basics.py', lang: 'python', source: TOKENIZE_BASICS }],
  sources: [
    { title: 'Anthropic docs: Token counting', url: 'https://docs.claude.com/en/docs/build-with-claude/token-counting' },
    { title: 'Neural Machine Translation of Rare Words with Subword Units (the BPE paper)', url: 'https://arxiv.org/abs/1508.07909' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Input', cost: 'Tokens' },
  steps: [
    {
      id: 't1-1',
      beat: 'problem',
      label: "Count the r's",
      description:
        "A reader asks the model to count the r's in strawberry. A child manages it. The model is about to fumble it, and the reason is upstream of intelligence.",
      metrics: { context: 'strawberry', cost: '—' },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [2, 7] },
      scene: withStates(
        scene(pmt, mdl, ans, ePm, token('t-txt', 'text', { on: 'e-pm', t: 0.5 }), note('n1', 460, 40, "Count the r's in strawberry. Trivial for a child -- and a famous stumbling block for models.", { w: 260, title: 'The request', state: 'accent' })),
        { prompt: 'active', 'e-pm': 'active', model: 'active' },
      ),
    },
    {
      id: 't1-2',
      beat: 'problem',
      label: 'Letters never arrive',
      description:
        'Before the model sees anything, your text is converted to vocabulary ids. Whatever counting ability we imagine it has, it never gets the letters to count.',
      metrics: { context: 'strawberry', cost: 2 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [10] },
      scene: withStates(
        scene(pmt, tkz, mdl, ans, ePt, eTm, eMa, token('t-txt', 'text', { on: 'e-pt', t: 0.55 }), note('n2', 460, 40, 'Text becomes ids on the way in. The model only ever receives chunk numbers.', { w: 260, title: 'On the way in', state: 'accent' })),
        { tokenizer: 'accent', 'e-pt': 'active', 'e-tm': 'active', prompt: 'dim' },
      ),
    },
    {
      id: 't1-3',
      beat: 'technique',
      label: 'Split into chunks',
      description:
        "The tokenizer cuts text into learned chunks: straw plus berry. Cut points come from training data, not from grammar or syllables.",
      metrics: { context: '10 letters', cost: 2 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [4] },
      scene: withStates(
        scene(pmt, tkz, mdl, ans, ePt, eTm, eMa, token('t-c1', 'straw', { at: 'tokenizer' }), token('t-c2', 'berry', { at: 'tokenizer' }), note('n3', 460, 40, "Learned chunks, not syllables: straw + berry. Where to cut is learned, not linguistic.", { w: 260, title: 'The split' })),
        { tokenizer: 'active', 'e-pt': 'active' },
      ),
    },
    {
      id: 't1-4',
      beat: 'technique',
      label: 'Chunks become ids',
      description:
        'Each chunk is swapped for its row number in the vocabulary. strawberry becomes the id list [314, 1027] -- two integers where ten letters used to be.',
      metrics: { context: '[314, 1027]', cost: 2 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [5, 10] },
      scene: withStates(
        scene(pmt, tkz, mdl, ans, badge(vcb, 'vocab', '50k'), idsDoc, ePt, eTm, eTv, token('t-id', 'id 314', { on: 'e-tv', t: 0.5 }), note('n4', 30, 200, 'Look up each chunk, emit its row number. The letters are gone at this point.', { w: 190, title: 'The swap', state: 'accent' })),
        { vocab: 'accent', 'e-tv': 'active', ids: 'accent' },
      ),
    },
    {
      id: 't1-5',
      beat: 'technique',
      label: 'Everything is ids',
      description:
        'Not just this word: the system prompt, the conversation history, the tool definitions -- all of it enters the model as a list of ids, and all of it is billed that way.',
      metrics: { context: 'whole prompt', cost: 2 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [10] },
      scene: withStates(
        scene(pmt, tkz, mdl, ans, vcb, badge(idsDoc, 'ids', '2 ids'), eTm, eVm, token('t-id2', '314', { on: 'e-vm', t: 0.5 }), note('n5', 30, 200, 'Prompt, history, tools: the context window is a list of ids. Count in ids, pay in ids.', { w: 190, title: 'The window', state: 'accent' })),
        { ids: 'active', 'e-vm': 'active', model: 'active', tokenizer: 'dim' },
      ),
    },
    {
      id: 't1-6',
      beat: 'technique',
      label: "Where are the r's?",
      description:
        "The r's are inside chunk 314 -- but the model sees only the id. The letters are not attached to what it receives.",
      metrics: { context: 'chunk 314', cost: 2 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [12, 13, 14] },
      scene: withStates(
        scene(pmt, mdl, ans, idsDoc, chk, eMa, note('n6', 250, 190, "The r's live inside chunk 314. The model holds the id; the letters it encodes never arrive.", { w: 210, title: 'Zoom in', state: 'accent' })),
        { chunk: 'accent', ids: 'dim', model: 'dim' },
      ),
    },
    {
      id: 't1-7',
      beat: 'technique',
      label: 'Different tokenizer, different cuts',
      description:
        'Another tokenizer might cut st + raw + berry. Token counts are tokenizer-specific: the same text is a different list of ids for a different model.',
      metrics: { context: 3, cost: 3 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [4] },
      scene: withStates(
        patch(
          patch(
            withStates(
              scene(pmt, tkz, mdl, ans, vcb, idsDoc, ePt, eTm, eTv, note('n8', 30, 200, 'Another tokenizer cuts st + raw + berry. Counts differ per model -- never assume.', { w: 190, title: 'No standard', state: 'accent' })),
              { tokenizer: 'accent', ids: 'accent' },
            ),
            'ids',
            { label: '[18, 466, 1027]' },
          ),
          'tokenizer',
          { badge: '3 chunks' },
        ),
        { ids: 'accent' },
      ),
    },
    {
      id: 't1-8',
      beat: 'insight',
      label: 'Counting is spelling backwards',
      description:
        "To count r's, the model would have to spell straw out letter by letter -- reconstructing text it never received, from memory of what that chunk usually looks like.",
      metrics: { context: 'chunk 314', cost: 2 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [12, 13] },
      scene: withStates(
        scene(chk, mdl, ans, note('n7', 250, 190, "Counting means spelling straw out from memory of similar chunks. Recall, not perception.", { w: 210, title: 'Why it is hard', state: 'accent' })),
        { chunk: 'active' },
      ),
    },
    {
      id: 't1-9',
      beat: 'case',
      label: 'Confidently wrong',
      description:
        'Asked directly, the model produces a fluent, confident, wrong count. Fluency is not inspection -- nothing in what it received lets it verify the answer.',
      metrics: { context: 'strawberry', cost: 3 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [12, 13, 14] },
      scene: withStates(
        scene(
          { ...mdl, state: 'error' },
          { ...ans, label: "2 r's", state: 'error' },
          chk,
          eMa,
          token('t-wrong', '2', { at: 'answer', state: 'error' }),
          note('n9', 250, 190, 'A fluent wrong answer: 2. Nothing it received lets it check its own spelling.', { w: 210, title: 'The trap', state: 'error' }),
        ),
        { answer: 'error', 'e-ma': 'error' },
      ),
    },
    {
      id: 't1-10',
      beat: 'case',
      label: 'Route counting to code',
      description:
        "The reliable fix: give the question to code. word.count finds 3 deterministically. When a task needs symbols, route it to a tool that actually sees them.",
      metrics: { context: 'strawberry', cost: 3 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [16, 17] },
      scene: withStates(
        scene(
          tool,
          mdl,
          { ...ans, label: "3 r's", state: 'success' },
          token('t-ans', '3', { at: 'answer', state: 'success' }),
          eMa,
          note('n10', 250, 190, 'Deterministic and exact. Symbol questions belong in tools, not in the weights.', { w: 210, title: 'The fix', state: 'success' }),
        ),
        { tool: 'success', answer: 'success' },
      ),
    },
    {
      id: 't1-11',
      beat: 'recap',
      label: 'Tokens, not letters',
      description:
        'The model reads chunks with ids, chunks differ per tokenizer, and symbol questions belong in code. Keep those three in mind every time a prompt leans on spelling.',
      metrics: { context: 'strawberry', cost: 3 },
      codeRef: { file: 'tokenize_basics.py', highlightLines: [10, 17] },
      scene: withStates(
        scene(pmt, tkz, mdl, ans, vcb, idsDoc, ePt, eTm, eMa, eTv,
          note('r1', 30, 40, "The model's alphabet is chunks with ids, never letters.", { w: 200, title: '1 · No letters' }),
          note('r2', 250, 40, 'Splits differ per tokenizer; count with the real one.', { w: 200, title: '2 · Varies' }),
          note('r3', 470, 40, 'Letter questions belong in tools that see strings.', { w: 200, title: '3 · Delegate' }),
        ),
        { prompt: 'accent', ids: 'accent' },
      ),
    },
  ],
};

/* ── s-tok-2: BPE: bytes in, tokens out ─────────────────────────────────── */

const corp = node('doc', 'corpus', 30, 40, 'low lower lowest', { w: 160, h: 90, sublabel: '16 bytes' });
const seq = node('list', 'seq', 250, 40, 'sequence', { w: 190, h: 120, sublabel: '16 bytes' });
const voc = node('list', 'vocab', 520, 40, 'vocabulary', { w: 200, h: 120, sublabel: '0..255 = bytes' });
const mrg = node('pill', 'merge', 250, 260, 'merge rule', { w: 190, h: 48, sublabel: 'most frequent pair' });
const newDoc = node('doc', 'newt', 30, 200, 'slowest', { w: 160, h: 90, sublabel: 'not in training' });
const oddDoc = node('doc', 'oddt', 30, 200, 'x9$lQ%', { w: 160, h: 90, sublabel: 'never seen' });
const eCs = edge('e-cs', 'corpus', 'seq', { label: 'split to bytes' });
const eSm = edge('e-sm', 'seq', 'merge', { label: 'count pairs' });
const eMs = edge('e-ms', 'merge', 'seq', { label: 'rewrite', curve: 0.35, dashed: true });
const eMv = edge('e-mv', 'merge', 'vocab', { label: 'new id', dashed: true });
const eNm = edge('e-nm', 'newt', 'merge', { label: 'encode' });
const zBpe = zone('z-bpe', 230, 20, 510, 300, 'BPE TRAINING LOOP');

const tok2: Lesson = {
  id: 's-tok-2',
  title: 'BPE: bytes in, tokens out',
  minutes: 6,
  summary:
    'BPE starts from 256 byte tokens and repeatedly merges the most frequent adjacent pair, so common text compresses into few chunks while rare text stays near byte level.',
  code: [{ file: 'bpe_merge.py', lang: 'python', source: BPE_MERGE }],
  sources: [
    { title: 'Neural Machine Translation of Rare Words with Subword Units (the BPE paper)', url: 'https://arxiv.org/abs/1508.07909' },
    { title: 'Anthropic docs: Token counting', url: 'https://docs.claude.com/en/docs/build-with-claude/token-counting' },
  ],
  metricLabels: { turn: null, toolCalls: 'Merges', context: 'Seq len', cost: 'Vocab' },
  steps: [
    {
      id: 't2-1',
      beat: 'problem',
      label: 'A word list cannot cope',
      description:
        'The obvious fix for tokenizing is a dictionary of whole words. It chokes on anything new: names, typos, code, wordplay. The tail of possible strings is infinite.',
      metrics: { toolCalls: 0, context: 16, cost: 10000 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [1, 5] },
      scene: withStates(
        patch(
          patch(
            scene(corp, seq, voc, eCs, token('t-unk', 'unk', { at: 'vocab', state: 'error' }), note('n1', 250, 210, 'A fixed word list hits strings it has never seen. The tail of text is infinite.', { w: 210, title: 'The wall', state: 'error' })),
            'vocab',
            { sublabel: 'whole words only' },
          ),
          'e-cs',
          { label: 'split to words' },
        ),
        { corpus: 'active', seq: 'active', 'e-cs': 'active', vocab: 'error' },
      ),
    },
    {
      id: 't2-2',
      beat: 'problem',
      label: 'Start from bytes instead',
      description:
        'BPE starts from the 256 byte values, which cover every string ever written. Nothing is ever unknown -- then it learns merges to compress them.',
      metrics: { toolCalls: 0, context: 16, cost: 256 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [5, 6] },
      scene: withStates(
        scene(corp, badge(seq, 'seq', '16'), badge(voc, 'vocab', '256'), eCs, zBpe, note('n2', 250, 210, 'Bytes never fail: 256 symbols cover everything. Merges will compress from there.', { w: 210, title: 'Byte floor', state: 'accent' })),
        { corpus: 'accent', seq: 'accent', vocab: 'accent', 'e-cs': 'active' },
      ),
    },
    {
      id: 't2-3',
      beat: 'technique',
      label: 'Count every adjacent pair',
      description:
        'Scan the sequence and count every adjacent pair. In our toy corpus l+o appears three times -- the first merge is decided by a popularity contest.',
      metrics: { toolCalls: 0, context: 16, cost: 256 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [10] },
      scene: withStates(
        scene(corp, badge(seq, 'seq', '16'), badge(voc, 'vocab', '256'), badge(mrg, 'merge', 'x3'), eCs, eSm, eMs, zBpe, token('t-pair', 'l+o', { on: 'e-sm', t: 0.5 }), note('n3', 30, 160, 'Every adjacent pair is counted. Winner: l+o, seen 3 times.', { w: 180, title: 'The tally', state: 'accent' })),
        { merge: 'accent', 'e-sm': 'active', seq: 'active' },
      ),
    },
    {
      id: 't2-4',
      beat: 'technique',
      label: 'Merge round 1: l+o',
      description:
        'Every l followed by o fuses into new token 256, pronounced lo. The 16-byte sequence becomes 13 pieces, and the vocabulary grows by one.',
      metrics: { toolCalls: 1, context: 13, cost: 257 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [12, 18] },
      scene: withStates(
        scene(corp, badge(seq, 'seq', '13'), badge(voc, 'vocab', '257'), badge(mrg, 'merge', 'x3'), eCs, eSm, eMs, eMv, zBpe, token('t-new', 'id 256', { on: 'e-mv', t: 0.5 }), note('n4', 30, 160, 'l+o fuses into id 256 (lo). Sequence: 16 down to 13 pieces.', { w: 180, title: 'Round 1', state: 'accent' })),
        { merge: 'active', vocab: 'accent', 'e-mv': 'active', 'e-ms': 'active' },
      ),
    },
    {
      id: 't2-5',
      beat: 'technique',
      label: 'Merge round 2: lo+w',
      description:
        'Count again: lo followed by w now appears three times. It fuses into id 257 -- and the actual word low now exists as a single token.',
      metrics: { toolCalls: 2, context: 10, cost: 258 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [10, 12] },
      scene: withStates(
        scene(corp, badge(seq, 'seq', '10'), badge(voc, 'vocab', '258'), badge(mrg, 'merge', 'x3'), eCs, eSm, eMs, eMv, zBpe, token('t-new', 'id 257', { on: 'e-mv', t: 0.5 }), note('n5', 30, 160, 'lo+w becomes 257 (low). Real words start existing as single tokens.', { w: 180, title: 'Round 2', state: 'accent' })),
        { merge: 'active', vocab: 'accent', 'e-mv': 'active' },
      ),
    },
    {
      id: 't2-6',
      beat: 'technique',
      label: 'Merge round 3: space+low',
      description:
        'The space byte joins in: space+low fuses into id 258, the chunk " low" with a leading space. Production tokenizers inherit word starts this way.',
      metrics: { toolCalls: 3, context: 8, cost: 259 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [12, 24] },
      scene: withStates(
        scene(corp, badge(seq, 'seq', '8'), badge(voc, 'vocab', '259'), badge(mrg, 'merge', 'x2'), eCs, eSm, eMs, eMv, zBpe, token('t-new', 'id 258', { on: 'e-mv', t: 0.5 }), note('n6', 30, 160, 'space+low -> 258 (" low"). Leading spaces ride inside tokens -- that is why word starts behave specially.', { w: 185, title: 'Round 3', state: 'accent' })),
        { merge: 'active', vocab: 'accent', 'e-mv': 'active' },
      ),
    },
    {
      id: 't2-7',
      beat: 'technique',
      label: 'Round 4, then stop',
      description:
        '" low" + e fuses into id 259 (" lowe"), twice. Sixteen bytes are now six tokens. Training stops at a chosen number of merges -- the vocabulary size is a dial.',
      metrics: { toolCalls: 4, context: 6, cost: 260 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [9, 23, 26] },
      scene: withStates(
        scene(corp, badge(seq, 'seq', '6'), badge(voc, 'vocab', '260'), badge(mrg, 'merge', 'x2'), eCs, eSm, eMs, eMv, zBpe, token('t-new', 'id 259', { on: 'e-mv', t: 0.5 }, { state: 'success' }), note('n7', 30, 160, 'Six bytes in, six tokens out. Stop at any budget -- 50k merges is a typical production choice.', { w: 185, title: 'Round 4', state: 'success' })),
        { merge: 'success', vocab: 'success', seq: 'success', 'e-mv': 'active' },
      ),
    },
    {
      id: 't2-8',
      beat: 'insight',
      label: 'Frequency is the compressor',
      description:
        'Merges follow frequency, so text shaped like the training corpus compresses into few tokens while unusual text stays close to byte level. Cost tracks familiarity.',
      metrics: { toolCalls: 4, context: 6, cost: 260 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [10, 24] },
      scene: withStates(
        scene(badge(seq, 'seq', '6'), badge(voc, 'vocab', '260'), mrg, eSm, eMv, zBpe, note('n8', 30, 160, 'Common text compresses; rare text stays near bytes. Your bill tracks how ordinary your text is.', { w: 185, title: 'The insight', state: 'accent' })),
        { merge: 'accent', vocab: 'accent', seq: 'accent' },
      ),
    },
    {
      id: 't2-9',
      beat: 'technique',
      label: 'Encode by replaying merges',
      description:
        'Encoding new text replays the learned merges in order. slowest was never in the corpus, yet it rides the old merges down to 5 tokens: s + low + e + s + t.',
      metrics: { toolCalls: 4, context: 5, cost: 260 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [28, 30, 42] },
      scene: withStates(
        patch(
          scene(newDoc, badge(seq, 'seq', '5'), badge(voc, 'vocab', '260'), mrg, eNm, eMs, eSm, zBpe, token('t-enc', 's low e s t', { on: 'e-ms', t: 0.6 }), note('n9', 30, 320, 'Replay the merges in order: slowest becomes s + low + e + s + t. New text rides old merges.', { w: 200, title: 'Encoding', state: 'accent' })),
          'merge',
          { label: 'replay merges', state: 'active' },
        ),
        { newt: 'accent', merge: 'active', seq: 'accent' },
      ),
    },
    {
      id: 't2-10',
      beat: 'case',
      label: 'Where it bites',
      description:
        'Rare bytes rarely merge: a string like x9$lQ% was never favored during training, so it stays near byte level and costs five tokens for six characters.',
      metrics: { toolCalls: 4, context: 5, cost: 260 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [26] },
      scene: withStates(
        scene(oddDoc, badge(seq, 'seq', '5'), badge(voc, 'vocab', '260'), mrg, eSm, zBpe, note('n10', 250, 210, 'Unusual strings stay byte-level: more tokens for the same idea. Code and math leak this way.', { w: 210, title: 'The leak', state: 'error' })),
        { oddt: 'error', merge: 'dim', seq: 'active' },
      ),
    },
    {
      id: 't2-11',
      beat: 'case',
      label: 'Merges freeze at training time',
      description:
        'The vocabulary is frozen when training ends. Slang coined tomorrow splits into raw bytes until a future model relearns the merges. You cannot patch it in.',
      metrics: { toolCalls: 4, context: 5, cost: 260 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [7, 30] },
      scene: withStates(
        scene(oddDoc, badge(seq, 'seq', '5'), badge(voc, 'vocab', '260 (frozen)'), mrg, eSm, eMv, zBpe, token('t-slang', 'new slang', { at: 'vocab', state: 'error' }), note('n11', 250, 210, 'Merges are frozen. New words pay the byte-level price until a model is retrained.', { w: 210, title: 'Frozen', state: 'accent' })),
        { vocab: 'accent', merge: 'dim' },
      ),
    },
    {
      id: 't2-12',
      beat: 'recap',
      label: 'Bytes up, merges down',
      description:
        'Three things to carry: bytes mean nothing is ever unknown, frequency picks the merges, and vocabulary size is a budget someone chose. Next lesson: what that budget buys.',
      metrics: { toolCalls: 4, context: 6, cost: 260 },
      codeRef: { file: 'bpe_merge.py', highlightLines: [1] },
      scene: withStates(
        scene(badge(seq, 'seq', '6'), badge(voc, 'vocab', '260'), mrg, zBpe,
          note('r1', 30, 160, '256 byte tokens cover every input.', { w: 180, title: '1 · Bytes' }),
          note('r2', 250, 320, 'Frequent pairs merge first; text compresses.', { w: 210, title: '2 · Frequency' }),
          note('r3', 480, 320, 'Vocabulary size is a dial someone chose.', { w: 210, title: '3 · Budget' }),
        ),
        { seq: 'success', vocab: 'success', merge: 'success' },
      ),
    },
  ],
};

/* ── s-tok-3: Vocabulary trade-offs ─────────────────────────────────────── */

const vPrompt = node('doc', 'prompt', 30, 70, 'your prompt', { w: 150, h: 90, sublabel: 'fixed text' });
const vTok = node('pill', 'tokenizer', 250, 90, 'tokenizer', { w: 150, h: 44, sublabel: 'vocab: a dial' });
const vSeq = node('list', 'seq', 250, 180, 'sequence', { w: 150, h: 70, sublabel: 'tokens out' });
const vAttn = node('pill', 'attn', 250, 300, 'attention', { w: 150, h: 44, sublabel: 'compares n x n' });
const vTable = node('db', 'etable', 500, 60, 'embedding table', { w: 180, h: 110, sublabel: 'vocab x 768' });
const vSoft = node('pill', 'softmax', 500, 220, 'output softmax', { w: 150, h: 44, sublabel: 'also vocab-sized' });
const eVpt = edge('e-vpt', 'prompt', 'tokenizer', { label: 'same words' });
const eVts = edge('e-vts', 'tokenizer', 'seq', { label: 'n tokens' });
const eVte = edge('e-vte', 'tokenizer', 'etable', { label: 'rows', dashed: true });
const eVta = edge('e-vta', 'seq', 'attn', { label: 'n x n' });
const eVso = edge('e-vso', 'seq', 'softmax', { label: 'logits' });

const tok3: Lesson = {
  id: 's-tok-3',
  title: 'Vocabulary trade-offs',
  minutes: 5,
  summary:
    'Vocabulary size trades a bigger embedding table and output layer against shorter sequences and cheaper attention -- around 50k the two bills balance, and your token bill follows the choice.',
  code: [{ file: 'vocab_math.py', lang: 'python', source: VOCAB_MATH }],
  sources: [
    { title: 'Anthropic docs: Token counting', url: 'https://docs.claude.com/en/docs/build-with-claude/token-counting' },
    { title: 'Neural Machine Translation of Rare Words with Subword Units (the BPE paper)', url: 'https://arxiv.org/abs/1508.07909' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Seq len', cost: 'Params' },
  steps: [
    {
      id: 't3-1',
      beat: 'problem',
      label: 'Two bills, one dial',
      description:
        'Vocabulary size is a dial with two bills attached: a bigger table of vectors, or longer sequences feeding attention. Turning it helps one side and costs the other.',
      metrics: { context: '—', cost: '—' },
      codeRef: { file: 'vocab_math.py', highlightLines: [1, 2] },
      scene: withStates(
        scene(vPrompt, vTok, vSeq, vAttn, vTable, vSoft, eVpt, eVts, eVte, eVta, eVso, note('n1', 460, 300, 'One dial, two bills: table size grows with vocab, sequence length shrinks with it.', { w: 250, title: 'The trade', state: 'accent' })),
        { tokenizer: 'accent', etable: 'accent', attn: 'accent' },
      ),
    },
    {
      id: 't3-2',
      beat: 'technique',
      label: 'Byte-level: cheap table, long tail',
      description:
        'At vocab 256 the table is tiny -- 256 rows -- but every word shatters into pieces: our prompt is 10 tokens, and attention compares them 100 ways.',
      metrics: { context: 10, cost: '0.2M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [5, 9] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '256'), badge(vSeq, 'seq', '10'), badge(vAttn, 'attn', '100'), badge(vTable, 'etable', '0.2M'), vSoft, eVpt, eVts, eVte, eVta, eVso, token('t-chip', 'st ra w', { on: 'e-vts', t: 0.5 }), note('n2', 460, 300, '256 vocab: table 0.2M params, but 10 tokens and 100 attention comparisons.', { w: 250, title: 'Bytes', state: 'accent' })),
        { tokenizer: 'active', seq: 'active', attn: 'active' },
      ),
    },
    {
      id: 't3-3',
      beat: 'technique',
      label: '32k: subwords arrive',
      description:
        'At 32k, common words become single tokens: the same prompt is 2 tokens and 4 attention comparisons. The price is a table 24.6M values deep.',
      metrics: { context: 2, cost: '24.6M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [9] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '32k'), badge(vSeq, 'seq', '2'), badge(vAttn, 'attn', '4'), badge(vTable, 'etable', '24.6M'), vSoft, eVpt, eVts, eVte, eVta, eVso, token('t-chip', 'quick', { on: 'e-vts', t: 0.5 }), note('n3', 460, 300, '32k vocab: whole words exist. Table grows to 24.6M; sequence drops to 2.', { w: 250, title: 'Subwords', state: 'accent' })),
        { tokenizer: 'active', etable: 'accent' },
      ),
    },
    {
      id: 't3-4',
      beat: 'technique',
      label: '50k: the common sweet spot',
      description:
        'Around 50k, nearly every frequent subword exists. Going bigger buys almost no length: 1.3 tokens per word drops to 1.2 at 200k. Diminishing returns set in.',
      metrics: { context: 2, cost: '38.4M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [4, 10] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '50k'), badge(vSeq, 'seq', '2'), badge(vAttn, 'attn', '4'), badge(vTable, 'etable', '38.4M'), vSoft, eVpt, eVts, eVte, eVta, eVso, note('n4', 460, 300, 'Past ~50k, extra tokens mostly sit unused: length savings flatten, table costs keep climbing.', { w: 250, title: 'The knee', state: 'accent' })),
        { tokenizer: 'active', etable: 'active' },
      ),
    },
    {
      id: 't3-5',
      beat: 'technique',
      label: '200k: heavy tables',
      description:
        'Push the dial to 200k and the embedding table alone is 153.6M values -- real parameters, real memory, all to shorten text that was already short.',
      metrics: { context: 2, cost: '153.6M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [9, 10] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '200k'), badge(vSeq, 'seq', '2'), badge(vAttn, 'attn', '4'), badge(vTable, 'etable', '153.6M'), vSoft, eVpt, eVts, eVte, eVta, eVso, note('n5', 460, 300, '200k vocab: 153.6M embedding values. Most rows serve rare tokens, rarely.', { w: 250, title: 'Overkill', state: 'error' })),
        { etable: 'error' },
      ),
    },
    {
      id: 't3-6',
      beat: 'technique',
      label: 'The hidden second copy',
      description:
        'The embedding table is not the only vocab-sized object: the output softmax needs a vocab-by-hidden weight matrix too. Big vocabulary doubles that bill.',
      metrics: { context: 2, cost: '+153.6M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [12, 14] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '200k'), badge(vSeq, 'seq', '2'), vAttn, badge(vTable, 'etable', '153.6M'), badge(vSoft, 'softmax', '+153.6M'), eVpt, eVts, eVte, eVta, eVso, note('n6', 460, 300, 'The output layer mirrors the table: another vocab-sized matrix. The dial bills twice.', { w: 250, title: 'Doubled', state: 'accent' })),
        { softmax: 'accent' },
      ),
    },
    {
      id: 't3-7',
      beat: 'technique',
      label: 'The other half: attention reads',
      description:
        'Long sequences also tax attention: every token is compared with every other, per layer, per head. Small vocabularies buy table savings with attention debt.',
      metrics: { context: 10, cost: '4 pairs' },
      codeRef: { file: 'vocab_math.py', highlightLines: [12, 14, 15] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '256'), badge(vSeq, 'seq', '10'), badge(vAttn, 'attn', '100'), badge(vTable, 'etable', '0.2M'), vSoft, eVpt, eVts, eVte, eVta, eVso, note('n7', 460, 300, 'At 10 tokens, 100 attention comparisons per layer-head. Length is a cost too.', { w: 250, title: 'Attention debt', state: 'accent' })),
        { attn: 'active', seq: 'active' },
      ),
    },
    {
      id: 't3-8',
      beat: 'insight',
      label: 'Why ~50k became common',
      description:
        'Around 50k the two curves cross: sequence length is already short, and table growth has not yet outrun it. That balance, not magic, made the number common.',
      metrics: { context: 2, cost: '38.4M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [4, 5] },
      scene: withStates(
        scene(vPrompt, badge(vTok, 'tokenizer', '50k'), badge(vSeq, 'seq', '2'), vAttn, badge(vTable, 'etable', '38.4M'), vSoft, eVpt, eVts, eVte, eVta, eVso, note('n8', 460, 300, 'Both bills balance near 50k: short enough sequences, tolerable tables.', { w: 250, title: 'The balance', state: 'accent' })),
        { tokenizer: 'success', etable: 'success' },
      ),
    },
    {
      id: 't3-9',
      beat: 'insight',
      label: 'Tokens are the unit of billing',
      description:
        'Your invoice and your context limit are counted in tokens -- the tokenizer output, not your characters. Vocabulary choice sets how far your words stretch.',
      metrics: { context: 2, cost: '38.4M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [9] },
      scene: withStates(
        scene(vPrompt, vTok, badge(vSeq, 'seq', '2'), vAttn, vTable, vSoft, eVpt, eVts, eVte, eVta, eVso, note('n9', 460, 300, 'Bills and limits count tokens. Same words, different tokenizer, different price.', { w: 250, title: 'The meter', state: 'accent' })),
        { seq: 'accent' },
      ),
    },
    {
      id: 't3-10',
      beat: 'case',
      label: 'Languages are not equal',
      description:
        'Scripts far from the training corpus split more: the same sentence can cost several times more tokens, hitting limits sooner and costing more per idea.',
      metrics: { context: 6, cost: '38.4M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [4, 5] },
      scene: withStates(
        patch(
          patch(
            scene(badge(vTok, 'tokenizer', '50k'), badge(vSeq, 'seq', '6'), vAttn, badge(vTable, 'etable', '38.4M'), vSoft, eVts, eVta, eVso, note('n10', 460, 300, 'Uncommon scripts split into more tokens: same meaning, sooner limits, higher cost.', { w: 250, title: 'Unequal', state: 'error' })),
            'prompt',
            { label: 'other scripts', sublabel: 'e.g. hindi', state: 'error' },
          ),
          'seq',
          { badge: '6' },
        ),
        { prompt: 'error', seq: 'error' },
      ),
    },
    {
      id: 't3-11',
      beat: 'case',
      label: 'Tokenizers are not swappable',
      description:
        'Model and tokenizer are a matched pair: the weights only make sense for the ids their tokenizer emits. Feeding ids from another vocabulary produces noise.',
      metrics: { context: '???', cost: '38.4M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [1] },
      scene: withStates(
        scene(vPrompt, { ...vTok, state: 'error', badge: 'wrong ids' }, vSeq, vAttn, vTable, vSoft, eVpt, eVts, eVte, eVta, eVso, note('n11', 460, 300, 'Never mix tokenizers across models. The id numbers mean nothing to the other weights.', { w: 250, title: 'Matched pair', state: 'error' })),
        { tokenizer: 'error' },
      ),
    },
    {
      id: 't3-12',
      beat: 'recap',
      label: 'Measure, then choose',
      description:
        'Count tokens on your own text, weigh table size against sequence length, and never move ids between models. The dial was set by someone -- now you know what it buys.',
      metrics: { context: 2, cost: '38.4M' },
      codeRef: { file: 'vocab_math.py', highlightLines: [5, 10] },
      scene: withStates(
        scene(vPrompt, vTok, vSeq, vAttn, vTable, vSoft, eVpt, eVts, eVte, eVta, eVso,
          note('r1', 30, 200, 'Count tokens on YOUR text, per language.', { w: 200, title: '1 · Measure' }),
          note('r2', 240, 210, 'Table params versus sequence length.', { w: 200, title: '2 · Balance' }),
          note('r3', 460, 360, 'Never mix tokenizers across models.', { w: 220, title: '3 · Stay matched' }),
        ),
        { tokenizer: 'success', seq: 'success', etable: 'success' },
      ),
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-tokenize',
  title: 'Tokenization',
  blurb: 'From bytes to ids: how text becomes the model alphabet, and what that alphabet costs.',
  lessons: [tok1, tok2, tok3],
};
