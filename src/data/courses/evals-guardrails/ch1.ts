/**
 * Chapter 1 — Measure First. The smallest eval set that catches real
 * regressions: questions with checks, assertions that can actually fail,
 * a judge calibrated on human labels, and a CI gate that blocks bad
 * prompt changes before users ever see them.
 */
import { badge, edge, node, note, patch, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── l-ev-1: Build a tiny eval set ─────────────────────────────────────── */

const EVAL_RUNNER = `# eval_runner.py -- the smallest honest eval loop. Real questions, each
# with a check the answer must pass. The pass rate is the feature's
# vital sign: record it, diff it, gate on it.

CASES = [
    # (question, expected substring). Written from real support tickets.
    ("Where is my refund?",      "5-7 business days"),
    ("Can I change my address?", "before it ships"),
    ("Do you ship to Alaska?",   "yes, all 50 states"),
    ("How do I reset my key?",   "settings > api keys"),
]

PROMPT_V1 = "Answer from the policy docs. State the exact window."
PROMPT_V2 = "Be warm! Reassure! Keep it short!"   # the tweak that felt better

# deterministic stand-in for the model call (swap in your provider)
REPLIES = {
    "Where is my refund?":      "refunds arrive in 5-7 business days",
    "Can I change my address?": "yes, before it ships",
    "Do you ship to Alaska?":   "yes, all 50 states",
    "How do I reset my key?":   "settings > api keys",
}

def llm(question, prompt):
    if prompt == PROMPT_V2 and "refund" in question:
        return "happy to help! refunds are quick!"   # warmth ate the facts
    return REPLIES[question]

def evaluate(prompt):
    return [q for q, expected in CASES if expected not in llm(q, prompt)]

for name, prompt in [("v1", PROMPT_V1), ("v2", PROMPT_V2)]:
    failed = evaluate(prompt)
    print(f"{name}: {len(CASES) - len(failed)}/{len(CASES)}  broken: {failed or 'none'}")
`;

const qset = node('list', 'qset', 40, 60, 'eval set', { badge: '20 Q', w: 150, h: 100 });
const pr1 = node('doc', 'pr1', 270, 60, 'prompt v1', { w: 120, h: 80, sublabel: 'baseline' });
const pr2 = node('doc', 'pr2', 270, 210, 'prompt v2', { w: 120, h: 80, sublabel: 'the tweak' });
const runn = node('pill', 'run', 470, 140, 'run suite', { w: 110 });
const score = node('doc', 'score', 630, 60, 'pass rate', { w: 110, h: 80, sublabel: '?' });
const log = node('list', 'log', 470, 260, 'per-case log', { w: 150, h: 80, badge: '0 fail' });
const eQs = edge('e-qs', 'qset', 'run', { label: 'each question' });
const eP1 = edge('e-p1', 'pr1', 'run', { label: 'system prompt' });
const eP2 = edge('e-p2', 'pr2', 'run', { label: 'system prompt' });
const eSc = edge('e-sc', 'run', 'score', { label: 'score' });
const eLg = edge('e-lg', 'run', 'log', { label: 'failures', dashed: true });

const evalSetLesson: Lesson = {
  id: 'l-ev-1',
  title: 'Build a tiny eval set',
  minutes: 6,
  summary:
    'Twenty real questions with a check each turn "it felt better" into a pass rate you can gate a release on.',
  code: [{ file: 'eval_runner.py', lang: 'python', source: EVAL_RUNNER }],
  sources: [
    { title: 'Anthropic docs: Define success cases', url: 'https://docs.claude.com/en/docs/test-and-evaluate/define-success' },
    { title: 'NIST AI Risk Management Framework', url: 'https://www.nist.gov/itl/ai-risk-management-framework' },
  ],
  metricLabels: { turn: null, toolCalls: 'Cases', context: null, cost: 'Pass rate' },
  steps: [
    {
      id: 'ev-1',
      beat: 'problem',
      label: 'Shipped on vibes',
      description:
        'You rewrote the support prompt to sound friendlier. It read better in the demo, so it shipped — and nothing recorded whether the answers were still right.',
      metrics: { toolCalls: '0 cases', cost: 'pass rate ?' },
      codeRef: { file: 'eval_runner.py', highlightLines: [13, 14] },
      scene: withStates(
        scene(pr1, pr2, score, note('n1', 40, 330, 'Two prompts, zero measurements. Nobody can say which one answers better.', { w: 200, state: 'error', title: 'No metric' })),
        { pr2: 'error', score: 'error' },
      ),
    },
    {
      id: 'ev-2',
      beat: 'technique',
      label: 'A set is question plus check',
      description:
        'Twenty real support questions, each paired with the substring a correct answer must contain. Written once, reused forever, owned like code.',
      metrics: { toolCalls: '20 cases' },
      codeRef: { file: 'eval_runner.py', highlightLines: [5, 6, 7, 8, 9, 10] },
      scene: withStates(
        scene(qset, pr1, pr2, runn, score, eQs, eP1, eP2, eSc, note('n2', 270, 330, 'One line each: a real question and the substring the answer must contain.', { w: 200, state: 'accent', title: 'The format' })),
        { qset: 'accent', pr2: 'dim' },
      ),
    },
    {
      id: 'ev-3',
      beat: 'technique',
      label: 'Run every case',
      description:
        'Each question runs through the prompt on its own. Twenty calls, a few minutes, no release cycle required.',
      metrics: { toolCalls: '7/20 cases' },
      codeRef: { file: 'eval_runner.py', highlightLines: [29, 30] },
      scene: withStates(
        scene(qset, pr1, runn, score, eQs, eP1, eSc, token('t1', 'Q7', { on: 'e-qs', t: 0.5 }, { state: 'accent' }), note('n3', 270, 330, 'Twenty real questions run through the prompt alone. Minutes, not a release cycle.', { w: 200, state: 'accent', title: 'The loop' })),
        { qset: 'active', run: 'active', 'e-qs': 'active' },
      ),
    },
    {
      id: 'ev-4',
      beat: 'technique',
      label: 'Score the suite',
      description:
        'v1 passes twenty of twenty. That number is now the feature contract — record it next to the prompt.',
      metrics: { toolCalls: '20 cases', cost: '20/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [32, 33, 34] },
      scene: withStates(
        patch(
          scene(qset, pr1, runn, score, eQs, eP1, eSc, token('t1', 'Q20', { on: 'e-sc', t: 0.6 }, { state: 'accent' }), note('n4', 270, 330, 'v1 scores 20 of 20. That number is the contract now.', { w: 200, state: 'accent', title: 'Baseline' })),
          'score',
          { badge: '20/20', sublabel: 'baseline' },
        ),
        { run: 'success', score: 'success' },
      ),
    },
    {
      id: 'ev-5',
      beat: 'technique',
      label: 'Failures leave a trail',
      description:
        'When a case breaks, the log names the question and the missed check. You can read the diff instead of guessing.',
      metrics: { toolCalls: '20 cases', cost: '20/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [29, 30] },
      scene: withStates(
        scene(qset, pr1, runn, score, log, eQs, eP1, eSc, eLg, note('n5', 40, 330, 'Each failure names its question and its expected check. You can read the diff.', { w: 200, state: 'accent', title: 'The diff' })),
        { log: 'accent', 'e-lg': 'active' },
      ),
    },
    {
      id: 'ev-6',
      beat: 'technique',
      label: 'Checks live in the test',
      description:
        'The expected substring is code in your suite, not a human squinting at output. The suite owns the definition of right.',
      metrics: { toolCalls: '20 cases', cost: '20/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [5, 30] },
      scene: withStates(
        scene(qset, pr1, runn, score, log, eQs, eP1, eSc, eLg, note('n6', 40, 330, 'The check is code in your suite, not a human squinting at output.', { w: 200, state: 'accent', title: 'Owned' })),
        { qset: 'accent', pr1: 'dim' },
      ),
    },
    {
      id: 'ev-7',
      beat: 'insight',
      label: 'The set is the spec',
      description:
        'When someone asks whether it got better, the suite answers first. Opinions come after the number.',
      metrics: { toolCalls: '20 cases', cost: '20/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [1, 2, 3] },
      scene: withStates(
        scene(qset, pr1, runn, score, log, eQs, eP1, eSc, eLg, note('n7', 630, 200, 'Did it get better? The suite answers before opinions do.', { w: 110, state: 'accent', title: 'Ask the data' })),
        { qset: 'success', run: 'success', score: 'success', log: 'success' },
      ),
    },
    {
      id: 'ev-8',
      beat: 'case',
      label: 'The tweak goes in',
      description:
        'Prompt v2 promises warmth. It scored better in a hallway demo — now it faces the twenty cases.',
      metrics: { toolCalls: '20 cases', cost: 'pass rate ?' },
      codeRef: { file: 'eval_runner.py', highlightLines: [14, 24, 25] },
      scene: withStates(
        scene(qset, pr1, pr2, runn, score, eQs, eP1, eP2, eSc, token('t2', 'v2', { on: 'e-p2', t: 0.5 }, { state: 'accent' }), note('n8', 40, 330, 'It read warmer in the demo. The suite has opinions.', { w: 200, state: 'accent', title: 'The change' })),
        { pr2: 'accent', 'e-p2': 'active' },
      ),
    },
    {
      id: 'ev-9',
      beat: 'case',
      label: 'Six cases break',
      description:
        'Fourteen of twenty. The warmer tone drifted into hedging, and six answers stopped stating the exact refund window.',
      metrics: { toolCalls: '20 cases', cost: '14/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [25, 26] },
      scene: withStates(
        scene(qset, pr1, pr2, runn, badge(score, 'score', '14/20'), badge(log, 'log', '6 fail'), eQs, eP1, eP2, eSc, eLg, note('n9', 40, 330, 'Warmth drifted into hedging: six answers stopped stating the exact window.', { w: 200, state: 'error', title: 'Regressions' })),
        { pr2: 'error', score: 'error', log: 'error' },
      ),
    },
    {
      id: 'ev-10',
      beat: 'insight',
      label: 'Feelings flip, numbers do not',
      description:
        'Felt better is a coin flip that lands differently per listener. Fourteen out of twenty is a fact the whole team can act on.',
      metrics: { toolCalls: '20 cases', cost: '14/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [1, 2, 3] },
      scene: withStates(
        scene(qset, pr1, pr2, runn, badge(score, 'score', '14/20'), badge(log, 'log', '6 fail'), eQs, eP1, eP2, eSc, eLg, note('n10', 630, 200, '"Felt better" is a coin flip. 14/20 is a fact.', { w: 110, state: 'accent', title: 'Facts' })),
        { qset: 'success', score: 'error', log: 'error', pr2: 'dim' },
      ),
    },
    {
      id: 'ev-11',
      beat: 'recap',
      label: 'Gate on the number',
      description:
        'Write twenty real questions, attach a check to each, and score every change. Tuning without counting is just rearranging furniture.',
      metrics: { toolCalls: '20 cases', cost: '20/20' },
      codeRef: { file: 'eval_runner.py', highlightLines: [30, 32, 34] },
      scene: withStates(
        scene(qset, pr1, pr2, runn, badge(score, 'score', '20/20'), badge(log, 'log', '0 fail'), eQs, eP1, eP2, eSc, eLg,
          note('r1', 40, 330, 'Write 20 real questions.', { w: 180, title: '1' }),
          note('r2', 270, 330, 'Attach a check to each.', { w: 180, title: '2' }),
          note('r3', 630, 200, 'Score every change, gate the release.', { w: 110, state: 'accent', title: '3' })),
        { qset: 'success', run: 'success', score: 'success', log: 'success', pr2: 'dim' },
      ),
    },
  ],
};

/* ── l-ev-2: Assertions that do not lie ────────────────────────────────── */

const ASSERTIONS = `# assertions.py -- checks that can actually fail. A false pass is worse
# than a false fail: it lies in your favor while you sleep.

import re

# the false pass: "yes" sits quietly inside "yes, but no"
def contains_naive(answer, needle):
    return needle.lower() in answer.lower()

# "yes, but" is its own verdict: assert the decision, not the word
HEDGED = re.compile(r"^\\s*yes\\s*,\\s*(but|however|although)\\b", re.I)
VERDICT = re.compile(r"^\\s*(yes|no)\\b", re.I)

def passes(answer, expected):
    if HEDGED.search(answer):
        return False            # a hedge is not a yes: fail, route to review
    m = VERDICT.match(answer)
    return m is not None and m.group(1).lower() == expected

def exact(answer, expected):
    return answer.strip().lower() == expected

ORDER = re.compile(r"\\border #(\\d{6})\\b")

def has_order_id(answer):
    return ORDER.search(answer) is not None

def schema_ok(data):
    # structure before prose: reject what you cannot parse
    return isinstance(data, dict) and "answer" in data and isinstance(data.get("citations"), list)

ANSWER = "Yes, but the return window closed in March."
print(contains_naive(ANSWER, "yes"))             # True  -- the assertion lied
print(passes(ANSWER, "yes"))                     # False -- and now it cannot
print(schema_ok({"answer": "5-7 days", "citations": [1]}))   # True
`;

const ans = node('doc', 'ans', 40, 60, 'model answer', { w: 130, h: 84, sublabel: 'raw output' });
const kinds = node('list', 'kinds', 240, 50, 'assertions', { w: 150, h: 100, badge: '4 kinds' });
const chk = node('diamond', 'chk', 470, 45, 'holds?', { w: 110, h: 84 });
const pass = node('pill', 'pass', 650, 55, 'PASS', { w: 80 });
const fail = node('pill', 'fail', 650, 170, 'FAIL', { w: 80 });
const lie = node('doc', 'lie', 240, 210, '"yes, but no"', { w: 140, h: 80, sublabel: 'hedged verdict' });
const eAn = edge('e-an', 'ans', 'chk', { label: 'run' });
const eTp = edge('e-tp', 'chk', 'pass', { label: 'true' });
const eTf = edge('e-tf', 'chk', 'fail', { label: 'false' });
const eLk = edge('e-lk', 'lie', 'chk', { label: 'also tested', dashed: true });

const assertionsLesson: Lesson = {
  id: 'l-ev-2',
  title: 'Assertions that do not lie',
  minutes: 6,
  summary:
    'An assertion states one way an answer can be wrong: contains, exact, regex and schema cover different holes, and a false pass lies to the score.',
  code: [{ file: 'assertions.py', lang: 'python', source: ASSERTIONS }],
  sources: [
    { title: 'Anthropic docs: Define success cases', url: 'https://docs.claude.com/en/docs/test-and-evaluate/define-success' },
  ],
  metricLabels: { turn: null, toolCalls: 'Checks', context: null, cost: 'False passes' },
  steps: [
    {
      id: 'as-1',
      beat: 'problem',
      label: 'The suite passed a refusal',
      description:
        'Last week the score said green while users saw refusals. The assertion had passed an answer that said no. Trust in the number died that day.',
      metrics: { toolCalls: '0 checks', cost: '1 false pass' },
      codeRef: { file: 'assertions.py', highlightLines: [1, 2] },
      scene: withStates(
        scene(ans, chk, pass, eAn, eTp, note('n1', 240, 330, 'The suite passed the answer that refused. Trust in the score died that day.', { w: 210, state: 'error', title: 'The lie' })),
        { chk: 'error', pass: 'error' },
      ),
    },
    {
      id: 'as-2',
      beat: 'technique',
      label: 'Four kinds, four holes',
      description:
        'Contains, exact match, regex and schema: each one catches a different way an answer can be wrong.',
      metrics: { toolCalls: '4 kinds', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [7, 11, 23, 28] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, eAn, eTp, eTf, note('n2', 40, 330, 'contains, exact, regex, schema: each catches a different way to be wrong.', { w: 210, state: 'accent', title: 'The toolbox' })),
        { kinds: 'accent' },
      ),
    },
    {
      id: 'as-3',
      beat: 'technique',
      label: 'contains: the first net',
      description:
        'Substring in the answer: fast, forgiving, and full of holes. It is the first filter, never the verdict.',
      metrics: { toolCalls: '1 check', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [7, 8] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, eAn, eTp, eTf, token('t1', 'text', { on: 'e-an', t: 0.5 }, { state: 'accent' }), note('n3', 40, 330, 'Substring in the answer: fast, forgiving, and full of holes.', { w: 210, state: 'accent', title: 'Cheap first' })),
        { ans: 'active', chk: 'active', 'e-an': 'active' },
      ),
    },
    {
      id: 'as-4',
      beat: 'case',
      label: 'The hedge sails through',
      description:
        'The answer says "yes, but no" — and contains("yes") matches it. The refusal passed as PASS, and the score lied in your favor.',
      metrics: { toolCalls: '1 check', cost: '1 false pass' },
      codeRef: { file: 'assertions.py', highlightLines: [6, 8, 32, 33] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, badge(lie, 'lie', 'contains: yes'), eAn, eTp, eTf, eLk, token('t2', '"yes, but no"', { on: 'e-lk', t: 0.6 }, { state: 'accent' }), note('n4', 40, 330, 'contains("yes") matches "yes, but no". The refusal passed as PASS.', { w: 210, state: 'error', title: 'False pass' })),
        { lie: 'accent', chk: 'error', pass: 'error', 'e-lk': 'error' },
      ),
    },
    {
      id: 'as-5',
      beat: 'technique',
      label: 'Assert the verdict',
      description:
        'A hedged verdict is its own outcome. Encode "yes, but" as a fail, and the check stops lying.',
      metrics: { toolCalls: '2 checks', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [11, 14, 15, 16] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, lie, eAn, eTp, eTf, eLk, note('n5', 40, 330, 'A hedged verdict is its own outcome. Encode "yes, but" as a fail.', { w: 210, state: 'accent', title: 'Design rule' })),
        { chk: 'success', lie: 'dim' },
      ),
    },
    {
      id: 'as-6',
      beat: 'technique',
      label: 'exact: for facts',
      description:
        'When the fact is a string — "5-7 business days" — require the string. Exact match belongs on ids, numbers and windows.',
      metrics: { toolCalls: '3 checks', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [20, 21] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, lie, eAn, eTp, eTf, eLk, note('n6', 40, 330, 'When the fact is a string, require the string.', { w: 210, state: 'accent', title: 'Strict on facts' })),
        { kinds: 'active', chk: 'success' },
      ),
    },
    {
      id: 'as-7',
      beat: 'technique',
      label: 'regex: shapes',
      description:
        'Order numbers, dates, currency: anchor the pattern and match the shape, so "order #419207" is either present or it is not.',
      metrics: { toolCalls: '3 checks', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [23, 25, 26] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, lie, eAn, eTp, eTf, eLk, note('n7', 40, 330, 'Order numbers, dates, currency: anchor the pattern, match the shape.', { w: 210, state: 'accent', title: 'Patterns' })),
        { kinds: 'active', chk: 'success' },
      ),
    },
    {
      id: 'as-8',
      beat: 'technique',
      label: 'schema: structure first',
      description:
        'JSON with required fields and types: reject the shape you cannot parse before arguing about the prose inside it.',
      metrics: { toolCalls: '4 checks', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [28, 29, 30] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, lie, eAn, eTp, eTf, eLk, note('n8', 40, 330, 'JSON with required fields and types: reject the shape you cannot parse.', { w: 210, state: 'accent', title: 'Structure' })),
        { kinds: 'active', chk: 'success' },
      ),
    },
    {
      id: 'as-9',
      beat: 'insight',
      label: 'A check is a hypothesis',
      description:
        'An assertion states one specific way the answer can be wrong. No check, no coverage — and the holes are exactly the failures you did not imagine.',
      metrics: { toolCalls: '4 kinds', cost: '0 false passes' },
      codeRef: { file: 'assertions.py', highlightLines: [1, 2] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, lie, eAn, eTp, eTf, eLk, note('n9', 650, 260, 'No check, no coverage of that failure mode.', { w: 90, state: 'accent', title: 'Coverage' })),
        { kinds: 'success', chk: 'success' },
      ),
    },
    {
      id: 'as-10',
      beat: 'case',
      label: 'Too strict lies too',
      description:
        'Exact match on "5-7 business days" fails the perfectly good "within a week". False alarms train the team to ignore red — a lie in the other direction.',
      metrics: { toolCalls: '4 kinds', cost: '2 false alarms' },
      codeRef: { file: 'assertions.py', highlightLines: [21, 34] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, badge(lie, 'lie', 'exact match'), eAn, eTp, eTf, eLk, token('t3', '"within a week"', { on: 'e-lk', t: 0.6 }, { state: 'accent' }), note('n10', 40, 330, 'exact() fails "within a week". False alarms train people to ignore red.', { w: 210, state: 'error', title: 'False alarm' })),
        { lie: 'accent', chk: 'error', fail: 'accent', 'e-lk': 'active' },
      ),
    },
    {
      id: 'as-11',
      beat: 'recap',
      label: 'Match strictness to cost',
      description:
        'Contains is a first net, hedges are their own verdict, and strictness should match the cost of a miss. Design assertions like you design alerts.',
      metrics: { toolCalls: '4 kinds', cost: '0 lies' },
      codeRef: { file: 'assertions.py', highlightLines: [11, 23, 28] },
      scene: withStates(
        scene(ans, kinds, chk, pass, fail, lie, eAn, eTp, eTf, eLk,
          note('r1', 40, 330, 'contains is a first net, not the verdict.', { w: 200, title: '1' }),
          note('r2', 250, 340, 'Encode hedges as fails.', { w: 180, title: '2' }),
          note('r3', 650, 260, 'Match strictness to the cost of a miss.', { w: 90, state: 'accent', title: '3' })),
        { kinds: 'success', chk: 'success' },
      ),
    },
  ],
};

/* ── l-ev-3: LLM-as-judge, with care ───────────────────────────────────── */

const JUDGE = `# judge.py -- a toy judge you can reason about: rubric weights, a visible
# position bonus, and agreement against human labels. Biases you can
# print are biases you can fix.

RUBRIC = {"on_topic": 3, "cites_source": 2}   # max honest score: 5
POSITION_BONUS = 1                            # the bug, kept in plain sight

def score(answer, question):
    text = answer.lower()
    points = 0
    if any(w in text for w in question.lower().split()[:3]):
        points += RUBRIC["on_topic"]
    if "[source]" in text or "http" in text:
        points += RUBRIC["cites_source"]
    return points

def judge(a, b, question, a_first=True):
    sa = score(a, question) + (POSITION_BONUS if a_first else 0)
    sb = score(b, question) + (0 if a_first else POSITION_BONUS)
    return "tie" if sa == sb else ("A" if sa > sb else "B")

def fair_pair(a, b, question):
    # score both orders; disagreement is position bias: escalate to a human
    first = judge(a, b, question, a_first=True)
    second = judge(a, b, question, a_first=False)
    return first if first == second else "swap-sensitive"

def agreement(judge_labels, human_labels):
    same = sum(j == h for j, h in zip(judge_labels, human_labels))
    return same / len(human_labels)

Q = "when is my refund?"
print(fair_pair("the refund takes 5 days [source]", "5 days, maybe?", Q))
JUDGE, HUMAN = ["yes", "yes", "no", "yes"], ["yes", "no", "no", "yes"]
print(f"judge/human agreement: {agreement(JUDGE, HUMAN):.0%}   gate needs 85%")
`;

const pairs = node('list', 'pairs', 40, 60, 'labeled pairs', { w: 150, h: 100, badge: '30 human' });
const ca = node('doc', 'ca', 270, 50, 'answer A', { w: 110, h: 70 });
const cb = node('doc', 'cb', 270, 180, 'answer B', { w: 110, h: 70 });
const jd = node('pill', 'jd', 460, 115, 'judge model', { w: 120, sublabel: 'scores 1-5' });
const vd = node('doc', 'vd', 640, 50, 'verdict', { w: 100, h: 70, sublabel: '?' });
const ag = node('doc', 'ag', 640, 180, 'agreement', { w: 100, h: 70, badge: '?' });
const eA = edge('e-a', 'ca', 'jd', { label: 'candidate' });
const eB = edge('e-b', 'cb', 'jd', { label: 'candidate' });
const eV = edge('e-v', 'jd', 'vd', { label: 'score' });
const eG = edge('e-g', 'jd', 'ag', { label: 'vs humans', dashed: true });

const judgeLesson: Lesson = {
  id: 'l-ev-3',
  title: 'LLM-as-judge, with care',
  minutes: 7,
  summary:
    'An LLM judge scores outputs against a rubric, but position and verbosity bias mean you calibrate it on human labels and gate on agreement.',
  code: [{ file: 'judge.py', lang: 'python', source: JUDGE }],
  sources: [
    { title: 'Anthropic docs: Define success cases', url: 'https://docs.claude.com/en/docs/test-and-evaluate/define-success' },
    { title: 'NIST AI Risk Management Framework', url: 'https://www.nist.gov/itl/ai-risk-management-framework' },
  ],
  metricLabels: { turn: null, toolCalls: 'Pairs judged', context: 'Rubric', cost: 'Agreement' },
  steps: [
    {
      id: 'jd-1',
      beat: 'problem',
      label: 'Better or worse?',
      description:
        'A human can read thirty answers in an afternoon. The feature ships five hundred a day. Nobody can say whether this week was better than last week.',
      metrics: { toolCalls: '0 pairs', cost: 'agreement ?' },
      codeRef: { file: 'judge.py', highlightLines: [28, 30] },
      scene: withStates(
        scene(ca, cb, note('n1', 40, 330, 'A human reads 30 answers in an afternoon. The feature ships 500 a day.', { w: 210, state: 'error', title: 'No scale' })),
        { ca: 'dim', cb: 'dim' },
      ),
    },
    {
      id: 'jd-2',
      beat: 'technique',
      label: 'Hire a judge',
      description:
        'A second model scores the outputs against your rubric. Tireless and cheap — and fallible in ways you must plan for.',
      metrics: { toolCalls: '0 pairs', cost: 'agreement ?' },
      codeRef: { file: 'judge.py', highlightLines: [17, 20] },
      scene: withStates(
        scene(ca, cb, jd, vd, eA, eB, eV, note('n2', 40, 330, 'A second model scores outputs against your rubric. Tireless, cheap, fallible.', { w: 210, state: 'accent', title: 'The judge' })),
        { jd: 'accent' },
      ),
    },
    {
      id: 'jd-3',
      beat: 'technique',
      label: 'The rubric is the prompt',
      description:
        '"5 means it cites the source and answers the question." A vague rubric produces a random judge; concrete anchors produce a usable one.',
      metrics: { toolCalls: '2 pairs', context: 'rubric' },
      codeRef: { file: 'judge.py', highlightLines: [5, 11, 13, 14] },
      scene: withStates(
        scene(ca, cb, jd, vd, eA, eB, eV, note('n3', 40, 330, '"5 means it cites the source and answers the question." Vague rubric, random judge.', { w: 210, state: 'accent', title: 'Anchors' })),
        { jd: 'active' },
      ),
    },
    {
      id: 'jd-4',
      beat: 'technique',
      label: 'Pairwise, both orders',
      description:
        'Show two candidates and ask which is better. Comparing two answers is far easier for a model to do reliably than scoring 1 to 5 in isolation.',
      metrics: { toolCalls: '2 pairs' },
      codeRef: { file: 'judge.py', highlightLines: [17, 20] },
      scene: withStates(
        scene(ca, cb, jd, badge(vd, 'vd', 'A'), eA, eB, eV, token('t1', 'A', { on: 'e-a', t: 0.5 }, { state: 'accent' }), token('t2', 'B', { on: 'e-b', t: 0.5 }, { state: 'accent' }), note('n4', 640, 260, 'Which is better is easier to judge than a bare 1-5 score.', { w: 100, state: 'accent', title: 'Pairwise' })),
        { ca: 'active', cb: 'active', 'e-a': 'active', 'e-b': 'active' },
      ),
    },
    {
      id: 'jd-5',
      beat: 'case',
      label: 'Position bias',
      description:
        'Swap the order of the two answers and the verdict flips. The first-read answer simply looks better — the judge is not comparing, it is anchoring.',
      metrics: { toolCalls: '2 pairs', cost: 'order matters' },
      codeRef: { file: 'judge.py', highlightLines: [6, 18, 19] },
      scene: withStates(
        scene(pairs, badge(ca, 'ca', 'read first'), cb, jd, vd, eA, eB, eV, note('n5', 40, 330, 'Swap the order and the verdict flips. The first-read answer looks better.', { w: 210, state: 'error', title: 'Swap test' })),
        { jd: 'error', vd: 'error', ca: 'error' },
      ),
    },
    {
      id: 'jd-6',
      beat: 'technique',
      label: 'Score both orders',
      description:
        'Run the pair as A,B and then B,A. When the two orders disagree, mark the case swap-sensitive and escalate it — never average the two lies.',
      metrics: { toolCalls: '4 scores' },
      codeRef: { file: 'judge.py', highlightLines: [22, 23, 24, 25, 26] },
      scene: withStates(
        scene(pairs, ca, cb, jd, badge(vd, 'vd', 'stable'), eA, eB, eV, note('n6', 40, 330, 'Run A,B then B,A. Disagreement is swap-sensitive: escalate, never average.', { w: 210, state: 'accent', title: 'The fix' })),
        { jd: 'accent', vd: 'success' },
      ),
    },
    {
      id: 'jd-7',
      beat: 'case',
      label: 'Verbosity bias',
      description:
        'Judges tilt toward longer answers: more words read as more effort. The rubric has to reward substance explicitly or it will reward length.',
      metrics: { toolCalls: '4 scores', cost: 'length bias' },
      codeRef: { file: 'judge.py', highlightLines: [5] },
      scene: withStates(
        scene(pairs, ca, badge(cb, 'cb', 'longer'), jd, vd, eA, eB, eV, note('n7', 40, 330, 'Judges tilt toward longer answers. Reward substance explicitly, or it rewards length.', { w: 210, state: 'error', title: 'Word tax' })),
        { cb: 'accent', vd: 'error' },
      ),
    },
    {
      id: 'jd-8',
      beat: 'technique',
      label: 'Calibrate on humans',
      description:
        'Thirty pairs a human already labeled. Run the judge on them first and count how often it agrees — that number decides how much you may trust it.',
      metrics: { toolCalls: '30 pairs' },
      codeRef: { file: 'judge.py', highlightLines: [28, 29, 30] },
      scene: withStates(
        scene(pairs, ca, cb, jd, vd, ag, eA, eB, eV, eG, token('t3', '30 labels', { on: 'e-g', t: 0.5 }, { state: 'accent' }), note('n8', 40, 330, 'Thirty pairs a human already labeled. Run the judge on them before trusting it.', { w: 210, state: 'accent', title: 'Ground truth' })),
        { pairs: 'accent', jd: 'active', 'e-g': 'active' },
      ),
    },
    {
      id: 'jd-9',
      beat: 'technique',
      label: 'Agreement 83%',
      description:
        'The judge matches humans on 83 percent of labeled pairs. Above roughly 85 you may gate releases on it; below, it only triages.',
      metrics: { toolCalls: '30 pairs', cost: '83%' },
      codeRef: { file: 'judge.py', highlightLines: [34, 35] },
      scene: withStates(
        scene(pairs, ca, cb, jd, vd, badge(ag, 'ag', '83%'), eA, eB, eV, eG, note('n9', 640, 260, 'Above 85% you may gate releases. Below, it only triages.', { w: 100, state: 'success', title: 'Threshold' })),
        { ag: 'success' },
      ),
    },
    {
      id: 'jd-10',
      beat: 'insight',
      label: 'Judge the judge',
      description:
        'The judge is itself a model with its own eval set: the human-labeled pairs. Agreeing with people is the only score that matters for a scorer.',
      metrics: { toolCalls: '30 pairs', cost: '83%' },
      codeRef: { file: 'judge.py', highlightLines: [1, 2, 3] },
      scene: withStates(
        scene(pairs, ca, cb, jd, vd, badge(ag, 'ag', '83%'), eA, eB, eV, eG, note('n10', 40, 330, 'The judge is a model with its own eval set. That is the whole trick.', { w: 210, state: 'accent', title: 'Meta-eval' })),
        { pairs: 'success', jd: 'success', ag: 'success' },
      ),
    },
    {
      id: 'jd-11',
      beat: 'case',
      label: 'Coin-flip judge',
      description:
        'Calibrate again after changing the rubric: a judge that agrees half the time is noise with a vocabulary, and it gates nothing.',
      metrics: { toolCalls: '30 pairs', cost: '50%' },
      codeRef: { file: 'judge.py', highlightLines: [29, 30] },
      scene: withStates(
        scene(pairs, ca, cb, jd, vd, badge(ag, 'ag', '50%'), eA, eB, eV, eG, note('n11', 40, 330, 'At 50% the judge is noise with a vocabulary. It gates nothing.', { w: 210, state: 'error', title: 'Noise' })),
        { ag: 'error', jd: 'error' },
      ),
    },
    {
      id: 'jd-12',
      beat: 'recap',
      label: 'Gate the gate',
      description:
        'Concrete rubric anchors, both orders scored, and agreement against human labels before the judge is allowed to gate anything.',
      metrics: { toolCalls: '30 pairs', cost: '85%+' },
      codeRef: { file: 'judge.py', highlightLines: [5, 22, 28] },
      scene: withStates(
        scene(pairs, ca, cb, jd, vd, badge(ag, 'ag', '83%'), eA, eB, eV, eG,
          note('r1', 40, 330, 'Rubric with concrete anchors.', { w: 190, title: '1' }),
          note('r2', 270, 330, 'Both orders; escalate swaps.', { w: 190, title: '2' }),
          note('r3', 640, 260, 'Agreement gates the gate.', { w: 100, state: 'accent', title: '3' })),
        { pairs: 'success', jd: 'success', ag: 'success' },
      ),
    },
  ],
};

/* ── l-ev-4: Regression-test every prompt ──────────────────────────────── */

const CI_GATE = `# ci_gate.py -- the eval suite runs in CI on every pull request, and the
# gate is an exit code: below baseline, the merge is blocked. The
# baseline lives in version control; changes to it are reviewed like code.

import sys

BASELINE = 20        # pinned pass count; re-record only in a reviewed commit

def gate(results, baseline):
    """results: [(question, passed)]. Returns the CI exit code."""
    failures = [q for q, ok in results if not ok]
    for q in failures:
        print(f"REGRESSION: {q}")     # name what broke, per case
    passed = len(results) - len(failures)
    print(f"eval: {passed}/{len(results)}  baseline: {baseline}")
    return 1 if passed < baseline else 0

PR_42 = [                            # "friendlier prompt", one row per case
    ("Where is my refund?", False),         # warmth ate the facts
    ("Do you ship to Alaska?", False),
    ("Can I change my address?", True),
] + [("case %02d" % i, True) for i in range(17)]

code = gate(PR_42, BASELINE)
print("merge BLOCKED" if code else "merge allowed")
sys.exit(code)
`;

const dev = node('user', 'dev', 30, 190, 'you', { sublabel: 'PR #42' });
const pr = node('rect', 'pr', 150, 185, 'PR #42', { sublabel: 'friendlier prompt' });
const suite = node('list', 'suite', 150, 55, 'eval set', { w: 150, h: 90, badge: '20 Q' });
const ci = node('diamond', 'ci', 370, 175, 'eval gate', { w: 120, h: 90, sublabel: 'pass >= baseline?' });
const base = node('db', 'base', 390, 55, 'baseline', { sublabel: 'main', badge: '20/20' });
const mg = node('pill', 'mg', 560, 190, 'merge', { w: 100 });
const up = node('cloud', 'up', 560, 320, 'model upgrade', { w: 150, sublabel: 'provider bumps weights' });
const eDp = edge('e-dp', 'dev', 'pr', { label: 'push' });
const ePr = edge('e-pr', 'pr', 'ci', { label: 'triggers' });
const eSu = edge('e-sc', 'suite', 'ci', { label: 'runs', dashed: true });
const eBc = edge('e-bc', 'base', 'ci', { label: 'compares', dashed: true });
const eCm = edge('e-cm', 'ci', 'mg', { label: 'verdict' });
const eUc = edge('e-uc', 'up', 'ci', { label: 'new weights', dashed: true });

const regressionLesson: Lesson = {
  id: 'l-ev-4',
  title: 'Regression-test every prompt',
  minutes: 6,
  summary:
    'The eval suite runs in CI on every pull request; a red gate blocks the merge, and the baseline is re-recorded deliberately after model upgrades.',
  code: [{ file: 'ci_gate.py', lang: 'python', source: CI_GATE }],
  sources: [
    { title: 'Anthropic docs: Define success cases', url: 'https://docs.claude.com/en/docs/test-and-evaluate/define-success' },
    { title: 'NIST AI Risk Management Framework', url: 'https://www.nist.gov/itl/ai-risk-management-framework' },
  ],
  metricLabels: { turn: null, toolCalls: 'Eval cases', context: null, cost: 'Gate' },
  steps: [
    {
      id: 'rg-1',
      beat: 'problem',
      label: 'Prompts ship untested',
      description:
        'Prompt edits deploy like copy changes: no tests, no review of behavior. The regression surfaces as a support ticket days later.',
      metrics: { toolCalls: '0 cases', cost: 'no gate' },
      codeRef: { file: 'ci_gate.py', highlightLines: [1, 2, 3] },
      scene: withStates(
        scene(dev, pr, eDp, note('n1', 330, 330, 'Prompt edits deploy like copy changes. Nobody diffs the behavior.', { w: 210, state: 'error', title: 'The gap' })),
        { dev: 'active', pr: 'error', 'e-dp': 'active' },
      ),
    },
    {
      id: 'rg-2',
      beat: 'technique',
      label: 'The suite lives in the repo',
      description:
        'cases.py sits next to the code and gets reviewed in pull requests. The eval set is a fixture, not a spreadsheet.',
      metrics: { toolCalls: '20 cases' },
      codeRef: { file: 'ci_gate.py', highlightLines: [18, 22] },
      scene: withStates(
        scene(dev, pr, suite, eDp, note('n2', 330, 330, 'cases.py sits next to the code and gets reviewed in pull requests.', { w: 210, state: 'accent', title: 'Versioned' })),
        { suite: 'accent', pr: 'dim' },
      ),
    },
    {
      id: 'rg-3',
      beat: 'technique',
      label: 'CI runs it on every push',
      description:
        'Every push runs the twenty cases against the prompt under test. No demo days, no vibes — a number on every commit.',
      metrics: { toolCalls: '20 cases' },
      codeRef: { file: 'ci_gate.py', highlightLines: [9, 11] },
      scene: withStates(
        scene(dev, pr, suite, ci, base, eDp, ePr, eSu, eBc, token('t1', 'push', { on: 'e-pr', t: 0.5 }, { state: 'accent' }), note('n3', 620, 130, 'Twenty cases run on every push. No demo days.', { w: 130, state: 'accent', title: 'Cadence' })),
        { pr: 'active', ci: 'active', 'e-pr': 'active', suite: 'active' },
      ),
    },
    {
      id: 'rg-4',
      beat: 'technique',
      label: 'Compare with the baseline',
      description:
        'The baseline is the pinned pass count from main. The gate asks one question: did this change keep the score at or above it?',
      metrics: { toolCalls: '20 cases', cost: 'gate 20/20' },
      codeRef: { file: 'ci_gate.py', highlightLines: [7, 15] },
      scene: withStates(
        patch(
          scene(dev, pr, suite, ci, base, mg, eDp, ePr, eSu, eBc, eCm, note('n4', 620, 130, 'The baseline is the pinned pass count from main.', { w: 130, state: 'accent', title: 'The pin' })),
          'ci',
          { badge: 'vs 20/20' },
        ),
        { base: 'accent', 'e-bc': 'active' },
      ),
    },
    {
      id: 'rg-5',
      beat: 'technique',
      label: 'Green: merge',
      description:
        'Twenty of twenty against baseline twenty: the gate opens in minutes, and the merge proceeds like any tested code change.',
      metrics: { toolCalls: '20 cases', cost: 'gate green' },
      codeRef: { file: 'ci_gate.py', highlightLines: [16, 25] },
      scene: withStates(
        scene(dev, pr, suite, ci, base, mg, eDp, ePr, eSu, eBc, eCm, token('t2', 'open', { on: 'e-cm', t: 0.5 }, { state: 'success' }), note('n5', 620, 130, '20 of 20: the gate opens in minutes.', { w: 130, state: 'success', title: 'Ship it' })),
        { ci: 'success', mg: 'success', 'e-cm': 'active' },
      ),
    },
    {
      id: 'rg-6',
      beat: 'case',
      label: 'Red: blocked',
      description:
        'The same tweak from lesson one arrives as a pull request: eighteen of twenty. The gate blocks the merge before any user sees the hedging.',
      metrics: { toolCalls: '20 cases', cost: 'gate red' },
      codeRef: { file: 'ci_gate.py', highlightLines: [11, 13, 16] },
      scene: withStates(
        patch(
          scene(dev, pr, suite, ci, base, mg, eDp, ePr, eSu, eBc, eCm, token('t2', 'block', { on: 'e-cm', t: 0.5 }, { state: 'error' }), note('n6', 620, 130, 'The tweak broke 2 cases. Merge blocked before users see it.', { w: 130, state: 'error', title: 'Blocked' })),
          'ci',
          { badge: '18/20' },
        ),
        { ci: 'error', mg: 'error', 'e-cm': 'error' },
      ),
    },
    {
      id: 'rg-7',
      beat: 'technique',
      label: 'The diff names the cases',
      description:
        'Failures print per case, not as a bare number. Fix the prompt or fix the case, then re-run — the loop is minutes long.',
      metrics: { toolCalls: '20 cases', cost: 'gate red' },
      codeRef: { file: 'ci_gate.py', highlightLines: [12, 13] },
      scene: withStates(
        scene(dev, badge(pr, 'pr', '2 regressions'), suite, ci, base, mg, eDp, ePr, eSu, eBc, eCm, note('n7', 150, 330, 'Failures print per case: fix the prompt or fix the case, then re-run.', { w: 200, state: 'accent', title: 'Actionable' })),
        { pr: 'error', suite: 'active' },
      ),
    },
    {
      id: 'rg-8',
      beat: 'case',
      label: 'The baseline rots quietly',
      description:
        'The provider upgrades the model. Your prompt did not change, but the behavior did — and a green gate says nothing, because nothing asked.',
      metrics: { toolCalls: '20 cases', cost: 'gate ?' },
      codeRef: { file: 'ci_gate.py', highlightLines: [7, 15] },
      scene: withStates(
        patch(
          scene(dev, pr, suite, ci, base, mg, up, eDp, ePr, eSu, eBc, eCm, eUc, token('t3', 'new weights', { on: 'e-uc', t: 0.5 }, { state: 'accent' }), note('n8', 150, 330, 'The provider upgraded the model. The prompt did not change; the behavior did.', { w: 200, state: 'error', title: 'Outside the diff' })),
          'ci',
          { badge: 'drift?' },
        ),
        { up: 'accent', ci: 'accent' },
      ),
    },
    {
      id: 'rg-9',
      beat: 'technique',
      label: 'Re-record, reviewed',
      description:
        'The suite catches the drift at the next run. A reviewed commit then re-records the baseline on purpose — a decision, not an accident.',
      metrics: { toolCalls: '20 cases', cost: 'gate 19/20' },
      codeRef: { file: 'ci_gate.py', highlightLines: [7] },
      scene: withStates(
        patch(
          patch(
            scene(dev, pr, suite, ci, base, mg, up, eDp, ePr, eSu, eBc, eCm, eUc, note('n9', 620, 130, 'A reviewed commit re-records the baseline on purpose.', { w: 130, state: 'accent', title: 'Deliberate' })),
            'base',
            { badge: '19/20' },
          ),
          'ci',
          { badge: '19/20 ok' },
        ),
        { base: 'accent', ci: 'success', 'e-bc': 'active' },
      ),
    },
    {
      id: 'rg-10',
      beat: 'insight',
      label: 'The gate is a decision',
      description:
        'The threshold encodes what the team accepts, automated. And because a run costs minutes, there is no excuse to skip it.',
      metrics: { toolCalls: '20 cases', cost: 'gate green' },
      codeRef: { file: 'ci_gate.py', highlightLines: [1, 2, 3] },
      scene: withStates(
        scene(dev, pr, suite, ci, base, mg, up, eDp, ePr, eSu, eBc, eCm, eUc, note('n10', 330, 330, 'The threshold encodes what the team accepts. Cheap runs run always.', { w: 210, state: 'accent', title: 'Automated' })),
        { ci: 'success', mg: 'success' },
      ),
    },
    {
      id: 'rg-11',
      beat: 'recap',
      label: 'Gate every change',
      description:
        'Suite in the repo, gate on every pull request, baseline changes reviewed like code. Prompts become software.',
      metrics: { toolCalls: '20 cases', cost: 'gate green' },
      codeRef: { file: 'ci_gate.py', highlightLines: [9, 16] },
      scene: withStates(
        scene(dev, pr, suite, ci, base, mg, up, eDp, ePr, eSu, eBc, eCm, eUc,
          note('r1', 150, 330, 'Suite in the repo, reviewed.', { w: 190, title: '1' }),
          note('r2', 370, 330, 'Gate every pull request.', { w: 180, title: '2' }),
          note('r3', 620, 130, 'Baseline changes are reviewed code.', { w: 130, state: 'accent', title: '3' })),
        { suite: 'success', ci: 'success', mg: 'success' },
      ),
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-ev-measure',
  title: 'Measure First',
  blurb: 'The smallest eval set that catches real regressions.',
  lessons: [evalSetLesson, assertionsLesson, judgeLesson, regressionLesson],
};
