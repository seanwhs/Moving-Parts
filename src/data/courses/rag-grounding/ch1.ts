/**
 * Chapter 1 — Why Models Forget. The model is a snapshot: its weights
 * froze at training time, so anything newer is invisible to it — and it
 * will still answer, fluently and wrong. Grounding moves the facts into
 * the prompt, where they live as text instead of weights.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── s-for-1: The knowledge cutoff problem ─────────────────────────────── */

const CUTTOFF_PROBE = `# cutoff_probe.py -- which questions can the weights even answer?
# Weights freeze at training time. Anything after the cutoff is not
# "unknown" to the model -- it is invisible, and the model will still
# produce fluent text. Audit the question set before trusting answers.

from datetime import date

TRAINING_CUTOFF = date(2024, 4, 1)   # last day represented in the weights

QUESTIONS = [
    ("How do I rotate an API key?",         date(2023, 2, 10)),
    ("What did the Q3 2024 review decide?", date(2024, 11, 5)),
    ("Who won the March 2025 board vote?",  date(2025, 3, 18)),
]


def needs_grounding(asked_on: date) -> bool:
    """True when the question concerns facts from after the cutoff."""
    return asked_on > TRAINING_CUTOFF


for question, asked_on in QUESTIONS:
    verdict = "ground it" if needs_grounding(asked_on) else "weights may know"
    print(f"{asked_on}  {verdict:16s}  {question}")
`;

const fu = node('user', 'u', 30, 200, 'analyst', { sublabel: 'asks about Q3' });
const fmo = node('cloud', 'mo', 400, 190, 'LLM', { sublabel: 'weights frozen' });
const fans = node('doc', 'ans', 640, 190, 'answer', { w: 96, h: 84 });
const feum = edge('e-um', 'u', 'mo', { label: 'question' });
const fema = edge('e-ma', 'mo', 'ans', { label: 'writes' });
const ftrain = node('doc', 'train', 150, 30, 'training data', { w: 110, h: 80, sublabel: 'web + books' });
const fcut = node('pill', 'cut', 320, 50, 'cutoff', { w: 90, sublabel: 'Apr 2024' });
const ffuture = node('doc', 'future', 440, 30, 'Q3 review', { w: 96, h: 80, sublabel: 'Nov 2024' });
const fetr = edge('e-tr', 'train', 'mo', { label: 'baked in', curve: 0.15 });
const fefu = edge('e-fu', 'future', 'mo', { label: 'never seen', dashed: true });
const fzw = zone('z-w', 370, 160, 200, 110, 'FROZEN WEIGHTS');
const frt = node('pill', 'rt', 560, 330, 'retrain', { w: 110, sublabel: 'weeks + $' });
const fert = edge('e-rt', 'mo', 'rt', { label: 'every refresh', dashed: true });
const fsrc = node('doc', 'src', 150, 330, 'q3-notes.md', { w: 110, h: 76, sublabel: 'the real notes' });
const fctx = node('doc', 'ctx', 330, 330, 'prompt', { w: 100, h: 76, sublabel: 'notes + question' });
const fes1 = edge('e-s1', 'src', 'ctx', { label: 'read' });
const fes2 = edge('e-s2', 'ctx', 'mo', { label: 'grounded call', curve: 0.15 });

const cutoffLesson: Lesson = {
  id: 's-for-1',
  title: 'The knowledge cutoff problem',
  minutes: 5,
  summary:
    'A model’s weights freeze at training time; anything later never entered them, and the model will still answer fluently and wrong.',
  code: [{ file: 'cutoff_probe.py', lang: 'python', source: CUTTOFF_PROBE }],
  sources: [
    { title: 'Retrieval-Augmented Generation paper (Lewis et al.)', url: 'https://arxiv.org/abs/2005.11401' },
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
  ],
  metricLabels: { turn: 'Question', toolCalls: null, context: 'Docs in prompt', cost: 'Answer cost' },
  steps: [
    {
      id: 'fo-1',
      beat: 'problem',
      label: 'A question from the future',
      description:
        'An analyst asks what the Q3 2024 review decided. The request flows to the model like any other question, and the model starts writing.',
      metrics: { turn: 1, context: '0 docs', cost: 'p95 1.1s' },
      scene: withStates(
        scene(fu, fmo, fans, feum, fema, token('t-q', 'question', { on: 'e-um', t: 0.5 }, { state: 'accent' })),
        { u: 'active', 'e-um': 'active', mo: 'active' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [10, 11, 12, 13] },
    },
    {
      id: 'fo-2',
      beat: 'problem',
      label: 'Fluent, detailed, invented',
      description:
        'The answer arrives as a confident summary of a meeting the model knows nothing about. Fluency is not knowledge — nothing flagged the gap.',
      metrics: { turn: 1, context: '0 docs', cost: 'p95 1.2s' },
      scene: withStates(
        scene(
          fu, fmo, fans, feum, fema,
          token('t-a', 'made it up', { on: 'e-ma', t: 0.6 }, { state: 'error' }),
          note('n1', 560, 320, 'Nothing in the pipeline knows the model lacks this fact — the prose looks exactly like a real answer.', { w: 180, state: 'error', title: 'The trap' }),
        ),
        { u: 'active', mo: 'active', ans: 'error', 'e-ma': 'error' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [22, 23, 24] },
    },
    {
      id: 'fo-3',
      beat: 'technique',
      label: 'Knowledge lives in weights',
      description:
        'During training, mountains of text were compressed into the model’s parameters. That copy of the world is fixed the day training ends.',
      metrics: { turn: 1, context: '0 docs', cost: 'p95 1.1s' },
      scene: withStates(
        scene(fu, fmo, fans, feum, fema, ftrain, fzw, fetr, note('n2', 560, 320, 'Training baked the corpus into the weights. That snapshot is what the model "knows".', { w: 180, title: 'Where knowledge sits' })),
        { train: 'accent', 'e-tr': 'active', mo: 'active', 'z-w': 'accent' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [8] },
    },
    {
      id: 'fo-4',
      beat: 'technique',
      label: 'The calendar moved on',
      description:
        'The cutoff pill marks where training data ends, in April 2024. The November review simply never entered the weights.',
      metrics: { turn: 1, context: '0 docs', cost: 'p95 1.1s' },
      scene: withStates(
        scene(fu, fmo, fans, feum, fema, ftrain, fzw, fetr, fcut, ffuture, note('n3', 560, 320, 'Anything after the cutoff date is not "unknown" — it was never there.', { w: 180, state: 'accent', title: 'The gap' })),
        { cut: 'accent', future: 'accent', train: 'success', mo: 'dim' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [8, 17, 18, 19] },
    },
    {
      id: 'fo-5',
      beat: 'technique',
      label: 'Never seen, still answered',
      description:
        'The dashed edge is the honest one: no data ever flowed from the review to the model. The model fills the silence with plausible prose.',
      metrics: { turn: 1, context: '0 docs', cost: 'p95 1.3s' },
      scene: withStates(
        scene(
          fu, fmo, fans, feum, fema, ftrain, fzw, fcut, ffuture, fetr, fefu,
          token('t-nv', 'no data', { on: 'e-fu', t: 0.5 }, { state: 'error' }),
          note('n4', 560, 320, 'Prompted about Q3, the model matches the style of a review summary and invents the contents.', { w: 180, state: 'error', title: 'Invention' }),
        ),
        { future: 'active', 'e-fu': 'active', ans: 'error', mo: 'error' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [18, 19, 22, 23, 24] },
    },
    {
      id: 'fo-6',
      beat: 'insight',
      label: 'A snapshot of the world',
      description:
        'The model is a photograph of its training corpus. The world keeps moving; the photograph cannot — and it does not know which parts have aged.',
      metrics: { turn: 1, context: '0 docs', cost: 'p95 1.3s' },
      scene: withStates(
        scene(fu, fmo, fans, feum, fema, ftrain, fzw, fcut, ffuture, fetr, fefu, note('n5', 90, 140, 'The weights are a photograph. The world keeps moving; the photograph cannot.', { w: 210, state: 'accent', title: 'Snapshot' })),
        { train: 'success', future: 'success', mo: 'dim', ans: 'dim' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [1, 2, 3, 4] },
    },
    {
      id: 'fo-7',
      beat: 'case',
      label: 'Who pays for the guess',
      description:
        'The analyst books the wrong date in a client email. A confident wrong answer costs more than an honest "I do not know" ever would.',
      metrics: { turn: 2, context: '0 docs', cost: '3h rework' },
      scene: withStates(
        scene(fu, fmo, feum, fema, ftrain, fzw, fcut, ffuture, fetr, fefu, badge(fans, 'ans', 'acted on'), note('n6', 560, 320, 'Nobody questioned the answer, because nothing about it looked uncertain.', { w: 180, state: 'error', title: 'Blast radius' })),
        { u: 'error', ans: 'error', future: 'error' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [12, 23, 24] },
    },
    {
      id: 'fo-8',
      beat: 'case',
      label: 'Retraining is not a patch',
      description:
        'The obvious fix — retrain on newer data — takes weeks, costs real money, and lands behind the news again. It cannot be the answer for facts that change daily.',
      metrics: { turn: 1, context: '0 docs', cost: '$$$$ per run' },
      scene: withStates(
        scene(fu, fmo, fans, feum, fema, ftrain, fzw, fcut, ffuture, fetr, fefu, frt, fert, note('n7', 300, 340, 'Refreshes are slow and expensive, and the snapshot is stale on arrival. Per-question facts need a different mechanism.', { w: 220, state: 'error', title: 'Dead end' })),
        { rt: 'accent', 'e-rt': 'active', mo: 'error' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [2, 3, 4] },
    },
    {
      id: 'fo-9',
      beat: 'technique',
      label: 'The fix lives outside',
      description:
        'The notes themselves can ride in the prompt. The model reads them at answer time — no weights involved, no retraining, current as of this second.',
      metrics: { turn: 1, context: '1 doc', cost: 'p95 1.4s' },
      scene: withStates(
        scene(
          fu, fmo, fans, feum, fema, ftrain, fzw, fcut, ffuture, fetr, fefu, fsrc, fctx, fes1, fes2,
          token('t-g', 'notes', { on: 'e-s2', t: 0.5 }, { state: 'accent' }),
          note('n8', 560, 300, 'The facts travel as text, in the prompt. The model reads instead of recalls.', { w: 180, state: 'accent', title: 'Grounding' }),
        ),
        { src: 'accent', ctx: 'accent', 'e-s2': 'active', mo: 'success', ans: 'success' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [17, 18, 19] },
    },
    {
      id: 'fo-10',
      beat: 'recap',
      label: 'Snapshot plus live text',
      description:
        'Two kinds of knowledge, two mechanisms: stable patterns in frozen weights, live facts as text in the prompt. The next lesson makes that a contract.',
      metrics: { turn: 1, context: '1 doc', cost: 'p95 1.4s' },
      scene: withStates(
        scene(
          fu, fmo, fans, feum, fema, ftrain, fzw, fcut, ffuture, fetr, fefu, fsrc, fctx, fes1, fes2,
          note('r1', 90, 140, 'Weights freeze the day training ends.', { w: 210, title: '1 · The snapshot' }),
          note('r2', 560, 300, 'Live facts arrive as prompt text — that is grounding.', { w: 180, state: 'accent', title: '2 · The fix' }),
        ),
        { train: 'dim', mo: 'active', ctx: 'accent', ans: 'success' },
      ),
      codeRef: { file: 'cutoff_probe.py', highlightLines: [8, 19] },
    },
  ],
};

/* ── s-for-2: Grounding vs memorizing ──────────────────────────────────── */

const GROUNDED_PROMPT = `# grounded_prompt.py -- the prompt IS the grounding contract.
# Sources first, question last, and the rules say where answers
# may come from. Budget enforcement drops passages, never rules.

PASSAGES = [
    ("p1", "The refund window is 30 days from delivery."),
    ("p2", "Refunds are issued to the original payment method."),
    ("p3", "Gift cards are excluded from the refund window."),
]

HEADER = "Answer ONLY from the passages below. If they do not\\ncontain the answer, say so.\\n\\n"

def build_prompt(question, passages, max_chars=1200):
    body = "".join(f"[{pid}] {text}\\n" for pid, text in passages)
    footer = f"\\nQuestion: {question}\\n"
    prompt = HEADER + body + footer
    while len(prompt) > max_chars and len(passages) > 1:
        passages = passages[:-1]              # drop the weakest, keep the rules
        body = "".join(f"[{pid}] {text}\\n" for pid, text in passages)
        prompt = HEADER + body + footer
    return prompt

print(build_prompt("Can I refund a gift card?", PASSAGES))
`;

const gu = node('user', 'u', 28, 205, 'user', { sublabel: 'one question' });
const gmo = node('cloud', 'mo', 400, 70, 'LLM', { sublabel: 'same weights' });
const gansw = node('doc', 'answ', 630, 50, 'recall answer', { w: 100, h: 80 });
const gstore = node('db', 'store', 70, 320, 'doc store', { sublabel: 'current docs' });
const gret = node('pill', 'ret', 230, 330, 'retrieve', { w: 120, sublabel: 'search' });
const gctx = node('doc', 'ctx', 420, 320, 'prompt', { w: 110, h: 80, sublabel: 'sources + question' });
const gansg = node('doc', 'ansg', 630, 320, 'grounded answer', { w: 100, h: 80 });
const geum = edge('e-um', 'u', 'mo', { label: 'no sources' });
const gema = edge('e-ma', 'mo', 'answ', { label: 'recalls' });
const geus = edge('e-us', 'u', 'ret', { label: 'with retrieval', curve: 0.2 });
const gesr = edge('e-sr', 'store', 'ret', { label: 'passages' });
const gerc = edge('e-rc', 'ret', 'ctx', { label: 'assemble' });
const gecm = edge('e-cm', 'ctx', 'mo', { label: 'grounded call', curve: 0.15 });
const gemg = edge('e-mg', 'mo', 'ansg', { label: 'reads + writes' });
const gzwin = zone('z-win', 400, 300, 150, 105, 'CONTEXT WINDOW');

const groundingLesson: Lesson = {
  id: 's-for-2',
  title: 'Grounding vs memorizing',
  minutes: 5,
  summary:
    'Grounding changes where the answer lives: from frozen weights to the sources you place in the prompt — sources first, question last, answer only from them.',
  code: [{ file: 'grounded_prompt.py', lang: 'python', source: GROUNDED_PROMPT }],
  sources: [
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
    { title: 'Retrieval-Augmented Generation paper (Lewis et al.)', url: 'https://arxiv.org/abs/2005.11401' },
  ],
  metricLabels: { turn: null, toolCalls: 'Chunks fetched', context: 'Prompt size', cost: 'p95 latency' },
  steps: [
    {
      id: 'gg-1',
      beat: 'problem',
      label: 'Same question, two roads',
      description:
        'One user asks whether a gift card can be refunded. There are two ways the model can answer it, and only one of them is safe.',
      metrics: { toolCalls: '0', context: '6 tok', cost: 'p95 0.8s' },
      scene: withStates(
        scene(gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin, note('n0', 620, 150, 'Top road: pure recall. Bottom road: read supplied sources. Only one is safe.', { w: 130, state: 'accent', title: 'Two roads' })),
        { u: 'active', store: 'dim', ret: 'dim', ctx: 'dim', ansg: 'dim' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'gg-2',
      beat: 'problem',
      label: 'Road A: recall',
      description:
        'With nothing in the prompt, the model answers from memory. Memory goes stale — and the model cannot tell which parts have.',
      metrics: { toolCalls: '0', context: '6 tok', cost: 'p95 0.8s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          token('t-r', 'from memory', { on: 'e-ma', t: 0.6 }, { state: 'error' }),
          note('n1', 620, 150, 'The recalled policy is two versions old. It reads perfectly.', { w: 130, state: 'error', title: 'Road A' }),
        ),
        { u: 'active', mo: 'active', 'e-um': 'active', 'e-ma': 'error', answ: 'error' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [11] },
    },
    {
      id: 'gg-3',
      beat: 'technique',
      label: 'Road B: fetch first',
      description:
        'Before any model call, code reaches into the doc store and pulls the passages that bear on the question. Retrieval happens in your program.',
      metrics: { toolCalls: '3', context: '6 tok', cost: 'p95 0.9s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          token('t-f', 'passages', { on: 'e-sr', t: 0.5 }, { state: 'accent' }),
          note('n2', 620, 150, 'The store holds the current documents. Fetch beats hope.', { w: 130, title: 'Road B' }),
        ),
        { store: 'accent', ret: 'active', 'e-sr': 'active' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'gg-4',
      beat: 'technique',
      label: 'Sources enter the prompt',
      description:
        'The passages go into the context window first, numbered, with the question last and one rule: answer only from these sources.',
      metrics: { toolCalls: '3', context: '412 tok', cost: 'p95 1.0s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          token('p1', '[1]', { x: 445, y: 386 }, { state: 'accent' }),
          token('p2', '[2]', { x: 490, y: 386 }, { state: 'accent' }),
          note('n3', 620, 150, 'Sources first, question last. The header states the contract.', { w: 130, state: 'accent', title: 'The contract' }),
        ),
        { ctx: 'accent', 'z-win': 'accent', ret: 'active', 'e-rc': 'active' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [11, 13, 14, 15] },
    },
    {
      id: 'gg-5',
      beat: 'technique',
      label: 'Read, not recall',
      description:
        'The same frozen weights now receive the facts as input. Nothing about the model changed — what changed is what it is looking at.',
      metrics: { toolCalls: '3', context: '412 tok', cost: 'p95 1.6s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          token('p1', '[1]', { x: 445, y: 386 }),
          token('p2', '[2]', { x: 490, y: 386 }),
          token('t-read', 'sources', { on: 'e-cm', t: 0.5 }, { state: 'accent' }),
          note('n4', 620, 220, 'Same weights. Now reading instead of recalling.', { w: 130, title: 'The shift' }),
        ),
        { ctx: 'active', 'e-cm': 'active', mo: 'active', answ: 'dim' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [16] },
    },
    {
      id: 'gg-6',
      beat: 'technique',
      label: 'Grounded answer lands',
      description:
        'The answer reflects the current policy and carries citation markers. Every claim now has an address you can check.',
      metrics: { toolCalls: '3', context: '412 tok', cost: 'p95 1.9s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          token('t-ga', 'answer', { on: 'e-mg', t: 0.6 }, { state: 'success' }),
          note('n5', 620, 150, 'Cited and current. Every claim has an address.', { w: 130, state: 'success', title: 'Road B lands' }),
        ),
        { mo: 'active', 'e-mg': 'active', ansg: 'success' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [20, 21] },
    },
    {
      id: 'gg-7',
      beat: 'insight',
      label: 'Knowledge moved into context',
      description:
        'Grounding did not make the model smarter. It moved the knowledge: out of weights, into the text you ship with each request.',
      metrics: { toolCalls: '3', context: '412 tok', cost: 'p95 1.9s' },
      scene: withStates(
        scene(gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin, note('n6', 620, 150, 'The answer lives in the context you supply, not in the model.', { w: 130, state: 'accent', title: 'The move' })),
        { ctx: 'success', ansg: 'success' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'gg-8',
      beat: 'case',
      label: 'Too much of a good thing',
      description:
        'Forty passages fill the window and the relevant one drowns in the middle. Grounding has a budget too — more sources is not more truth.',
      metrics: { toolCalls: '40', context: '18,400 tok', cost: 'p95 3.6s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          badge(gctx, 'ctx', '40 srcs'),
          note('n7', 620, 150, 'Relevant fact lost in the middle of forty passages. The model skims.', { w: 130, state: 'error', title: 'Drowned' }),
        ),
        { ctx: 'error', ansg: 'dim', mo: 'error' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [17, 18, 19, 20] },
    },
    {
      id: 'gg-9',
      beat: 'case',
      label: 'Grounded in the wrong facts',
      description:
        'If the store holds an outdated memo, the pipeline confidently cites it. Grounding is only as good as what you ground in.',
      metrics: { toolCalls: '3', context: '380 tok', cost: 'p95 1.8s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          token('t-stale', 'stale memo', { on: 'e-sr', t: 0.5 }, { state: 'error' }),
          badge(gstore, 'store', 'v1'),
          note('n8', 620, 220, 'Garbage in, cited garbage out. Keep the store honest — chapter 4 handles drift.', { w: 130, state: 'error', title: 'Bad soil' }),
        ),
        { store: 'error', 'e-sr': 'error', ansg: 'error' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [6, 7, 8] },
    },
    {
      id: 'gg-10',
      beat: 'recap',
      label: 'The grounding contract',
      description:
        'Fetch relevant sources, put them first in the prompt, and demand answers only from them. Everything that follows — chunking, retrieval, evals — serves this contract.',
      metrics: { toolCalls: '3', context: '412 tok', cost: 'p95 1.9s' },
      scene: withStates(
        scene(
          gu, gmo, gansw, gstore, gret, gctx, gansg, geum, gema, geus, gesr, gerc, gecm, gemg, gzwin,
          note('r1', 620, 130, 'Fetch relevant sources.', { w: 125, title: '1' }),
          note('r2', 620, 205, 'Sources first, question last.', { w: 125, title: '2' }),
          note('r3', 620, 280, 'Answer only from them.', { w: 125, title: '3' }),
        ),
        { store: 'success', ctx: 'success', ansg: 'success', mo: 'dim' },
      ),
      codeRef: { file: 'grounded_prompt.py', highlightLines: [11, 13, 21] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-forget',
  title: 'Why Models Forget',
  blurb: 'The model is a snapshot: why its weights cannot know yesterday, and what grounding actually changes.',
  lessons: [cutoffLesson, groundingLesson],
};
