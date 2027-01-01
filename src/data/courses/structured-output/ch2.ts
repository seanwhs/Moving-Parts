/**
 * Chapter 2 — In Production. Streaming turns the reply into a growing
 * prefix you can render early; failures need a policy (retry, then
 * fallback); tool calls are the second door; and one schema drives the
 * whole typed pipeline from prompt to storage.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const PARTIAL = `# partial.py -- parse a growing prefix by closing what is still open
import json

def partial_parse(prefix):
    """Best-effort parse of an unfinished document. None = not yet."""
    stack, in_str, esc = [], False, False
    for ch in prefix:
        if in_str:
            if esc:
                esc = False
            elif ch == "\\\\":
                esc = True
            elif ch == '"':
                in_str = False
        elif ch == '"':
            in_str = True
        elif ch in "{[":
            stack.append(ch)
        elif ch in "}]":
            if stack:
                stack.pop()
    if in_str:
        prefix += '"'                       # stream stopped mid-string
    prefix += "".join("}" if b == "{" else "]" for b in reversed(stack))
    try:
        return json.loads(prefix)           # None on bare keys, mid-numbers
    except json.JSONDecodeError:
        return None

STREAM = ['{"city"', ': "Oslo"', ', "temp"', ': 12', ', "condition"', ': "rain"}']
text = ""
for tok in STREAM:
    text += tok
    print(f"{text!r:<42} -> {partial_parse(text)}")
`;

const RETRY_POLICY = `# retry_policy.py -- one guided retry, then a human, never a crash
import json

def mock_model(prompt):
    if "Validation failed" in prompt:
        return '{"refund_days": 30, "eligible": true}'    # retry fixes it
    return '{"refund_days": "30"}'                        # first try: wrong type

def validate(doc):
    if "refund_days" not in doc:
        return ["missing required field: refund_days"]
    if not isinstance(doc["refund_days"], (int, float)):
        return ["refund_days: expected number, got "
                + type(doc["refund_days"]).__name__]
    return []

def decide(max_retries=1):
    prompt = "Decide the refund window for order #8123. JSON only."
    for attempt in range(1 + max_retries):
        doc = json.loads(mock_model(prompt))
        errs = validate(doc)
        if not errs:
            return doc, attempt + 1, "ok"
        prompt += f"\\nValidation failed: {errs}. Return corrected JSON only."
    # out of budget: persist the raw output and queue it for review
    return None, attempt + 1, "queued for human review"

print(decide())               # retry succeeds: 2 turns
print(decide(max_retries=0))  # no budget: straight to the queue
`;

const TWO_DOORS = `# two_doors.py -- the data door and the action door
import json

TOOL = {
    "name": "refund_order",
    "description": "Refund one order. Irreversible.",
    "input_schema": {
        "type": "object",
        "properties": {"order_id": {"type": "string"}},
        "required": ["order_id"],
    },
}

def mock_model(mode):
    if mode == "data":
        return '{"refund_days": 30, "eligible": true}'    # a fact to use
    return json.dumps({"name": "refund_order",            # an act to run
                       "arguments": {"order_id": "#8123"}})

def handle(mode):
    out = json.loads(mock_model(mode))
    if mode == "data":
        # read-only: render, store, decide -- the model did none of it
        return f"render: window is {out['refund_days']} days"
    if out.get("name") != TOOL["name"]:
        return "reject: unknown tool"
    return f"execute {out['name']}({out['arguments']})"   # side effect here

print(handle("data"))
print(handle("action"))
`;

const PIPELINE = `// pipeline.ts -- one schema, four artifacts
import { z } from "zod";

// 1. the contract: single source of truth, shipped inside the prompt
const RefundDecision = z.object({
  refund_days: z.number().int().describe("whole days after purchase"),
  eligible: z.boolean(),
  currency: z.enum(["USD", "EUR"]),
});

// 2. the static type: derived, never hand-written
type RefundDecision = z.infer<typeof RefundDecision>;

// 3. the runtime gate: unknown bytes in, trusted data out
export function parseRefund(raw: string): RefundDecision {
  const json: unknown = JSON.parse(stripFences(raw));
  const parsed = RefundDecision.safeParse(json);
  if (!parsed.success) {
    // the message IS the retry prompt: precise paths, expected types
    const msg = parsed.error.issues
      .map((i) => i.path.join(".") + ": " + i.message)
      .join("; ");
    throw new Error(msg);
  }
  return parsed.data; // 4. the domain model: downstream never re-checks
}

function stripFences(text: string): string {
  return text.replace(/^\\s*\`\`\`(?:json)?\\s*|\\s*\`\`\`\\s*$/g, "").trim();
}
`;

/* ── l-so-4: Streaming partial JSON ─────────────────────────────────────── */

const sModel = node('cloud', 'model', 28, 85, 'model', { sublabel: 'stream: true' });
const sZone = zone('z-stream', 15, 20, 475, 205, 'THE STREAM');
const sDoc = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '(empty)' });
const sDocCity = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{"city":' });
const sDocOs = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{"city": "Os' });
const sDocFull = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{"city": "Oslo"' });
const sDocTemp = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{"city": "Oslo", "temp": 12' });
const sDocOne = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{"city": "Oslo", "temp": 1' });
const sDocBrace = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{"msg": "a}b"' });
const sDocDone = node('doc', 'doc', 215, 42, 'reply so far', { w: 250, h: 92, sublabel: '{ ... "condition": "rain" }' });
const sParse = node('pill', 'pparse', 245, 258, 'partial parse', { w: 145, sublabel: 'close + try' });
const sUi = node('list', 'ui', 545, 245, 'rendered UI', { w: 175, h: 115, sublabel: 'waiting...' });
const sUiCity = node('list', 'ui', 545, 245, 'rendered UI', { w: 175, h: 115, sublabel: 'city: Oslo' });
const sUiTemp = node('list', 'ui', 545, 245, 'rendered UI', { w: 175, h: 115, sublabel: 'city · temp: 12' });
const sUiAll = node('list', 'ui', 545, 245, 'rendered UI', { w: 175, h: 115, sublabel: 'city · temp · condition' });
const sUiHold = node('list', 'ui', 545, 245, 'rendered UI', { w: 175, h: 115, sublabel: 'temp: (holding)' });
const sEt = edge('e-tok', 'model', 'doc', { label: 'token' });
const sEp = edge('e-pd', 'doc', 'pparse', { label: 'prefix' });
const sEr = edge('e-ru', 'pparse', 'ui', { label: 'render' });

const streamingLesson: Lesson = {
  id: 'l-so-4',
  title: 'Streaming partial JSON',
  minutes: 6,
  summary:
    'With streaming the reply is a growing prefix: close the open syntax, parse each prefix, and render fields the moment their values complete.',
  code: [{ file: 'partial.py', lang: 'python', source: PARTIAL }],
  sources: [
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
    { title: 'Anthropic docs: Structured outputs', url: 'https://docs.claude.com/en/docs/build-with-claude/structured-outputs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Tokens', cost: 'First field' },
  steps: [
    {
      id: 'so4-1',
      beat: 'problem',
      label: 'Two seconds of a spinner',
      description:
        'Without streaming, the request is all-or-nothing: the user waits for every token before a single pixel changes.',
      metrics: { context: '0 / 300', cost: '2.1s' },
      scene: withStates(
        scene(sModel, sDoc, sUi, sEt, note('n1', 545, 60, 'Non-streaming: the user stares at a spinner until every token exists.', { w: 195, state: 'error', title: 'The wait' })),
        { model: 'active', doc: 'idle' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [32, 33, 34] },
    },
    {
      id: 'so4-2',
      beat: 'technique',
      label: 'stream: true',
      description:
        'Streaming flips the transport: tokens arrive one by one, and the client watches the reply being written.',
      metrics: { context: '3 / 300', cost: '2.1s' },
      scene: withStates(
        scene(
          badge(sDoc, 'doc', '3 tkn'), sModel, sZone, sUi, sEt,
          token('t-tok', 'token', { on: 'e-tok', t: 0.35 }, { state: 'accent' }),
        ),
        { 'z-stream': 'accent', 'e-tok': 'active', doc: 'accent' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [30, 32, 33, 34] },
    },
    {
      id: 'so4-3',
      beat: 'technique',
      label: 'A prefix is not JSON',
      description:
        'Halfway through, the text is just an open object with a bare key: not valid JSON, and no strict parser will accept it. Waiting is not the only option.',
      metrics: { context: '24 / 300', cost: '-' },
      scene: withStates(
        scene(
          badge(sDocCity, 'doc', '24 tkn'), sModel, sZone, sParse, sUi, sEt, sEp,
          note('n2', 30, 258, 'json.loads({"city":) raises: the object never closed.', { w: 200, state: 'error', title: 'Strict fails' }),
        ),
        { pparse: 'error', doc: 'active' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [26, 28] },
    },
    {
      id: 'so4-4',
      beat: 'technique',
      label: 'Close what is open',
      description:
        'The partial parser tracks open strings and brackets, appends whatever would close them, and parses again. The dangling prefix becomes a real object.',
      metrics: { context: '31 / 300', cost: '-' },
      scene: withStates(
        scene(
          badge(sDocOs, 'doc', '31 tkn'), sModel, sZone, sParse, sUi, sEt, sEp,
          note('n3', 30, 258, 'Append the missing quote and closing braces, then try again. Most prefixes come alive.', { w: 205, state: 'accent', title: 'The trick' }),
        ),
        { pparse: 'accent', doc: 'active' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [22, 23, 24] },
    },
    {
      id: 'so4-5',
      beat: 'technique',
      label: 'city renders early',
      description:
        'The city value closed, so it renders before the temperature has even started. The user reads real data while the stream runs.',
      metrics: { context: '45 / 300', cost: '0.6s' },
      scene: withStates(
        scene(
          badge(sDocFull, 'doc', '45 tkn'), sModel, sZone, sParse, sUiCity, sEt, sEp, sEr,
          token('t-f', 'city', { on: 'e-ru', t: 0.5 }, { state: 'success' }),
        ),
        { pparse: 'success', ui: 'accent', 'e-ru': 'active' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [32, 33, 34] },
    },
    {
      id: 'so4-6',
      beat: 'technique',
      label: 'More fields complete',
      description:
        'Each field completes the moment its value ends. The rendered UI fills in the order the model writes.',
      metrics: { context: '180 / 300', cost: '0.6s' },
      scene: withStates(
        scene(
          badge(sDocTemp, 'doc', '180 tkn'), sModel, sZone, sParse, sUiTemp, sEt, sEp, sEr,
          token('t-f', 'temp', { on: 'e-ru', t: 0.7 }, { state: 'success' }),
        ),
        { ui: 'active', doc: 'active' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [24, 33, 34] },
    },
    {
      id: 'so4-7',
      beat: 'technique',
      label: 'The object closes',
      description:
        'The final brace arrives, the strict parse finally succeeds, and every field is already on screen. Streaming turned a wait into a progress bar.',
      metrics: { context: '300 / 300', cost: '0.6s' },
      scene: withStates(
        scene(
          badge(sDocDone, 'doc', '300 tkn'), sModel, sZone, sParse, sUiAll, sEt, sEp, sEr,
        ),
        { doc: 'success', ui: 'success', pparse: 'success' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [24, 26] },
    },
    {
      id: 'so4-8',
      beat: 'insight',
      label: 'The grammar is predictable',
      description:
        'Closing a prefix is not a heuristic: the grammar reduces to one bracket stack plus an in-string flag. That is why partial parsing is trustworthy.',
      metrics: { context: 'done', cost: '0.6s' },
      scene: withStates(
        scene(
          sModel, sZone, sDocDone, sParse, sUiAll, sEt, sEp, sEr,
          note('n4', 30, 330, 'JSON reduces to one bracket stack and an in-string flag. Closing a prefix is deterministic, not guesswork.', { w: 230, state: 'accent', title: 'Why it works' }),
        ),
        { pparse: 'accent', doc: 'dim', ui: 'dim' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [6, 8, 17, 18, 19, 20, 21] },
    },
    {
      id: 'so4-9',
      beat: 'case',
      label: 'Numbers hide until they end',
      description:
        'Render the prefix temp: 1 and you have shown a wrong number. Values render only when their closing delimiter arrives.',
      metrics: { context: '289 / 300', cost: '-' },
      scene: withStates(
        scene(
          badge(sDocOne, 'doc', '289 tkn'), sModel, sZone, sParse, sUiHold, sEt, sEp, sEr,
          note('n5', 545, 130, '"temp": 1 renders as 1, then 12. Wrong data on screen: hold until the delimiter.', { w: 195, state: 'error', title: 'Mid-number' }),
        ),
        { ui: 'error', pparse: 'error' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [26, 28] },
    },
    {
      id: 'so4-10',
      beat: 'case',
      label: 'A brace inside a string',
      description:
        'The reply mentions a literal closing brace inside a string. A counter that ignores string state closes the object early and invents structure.',
      metrics: { context: 'mid-string', cost: '-' },
      scene: withStates(
        scene(
          badge(sDocBrace, 'doc', 'mid-string'), sModel, sZone, sParse, sUiAll, sEt, sEp, sEr,
          note('n6', 545, 130, 'A literal } inside a string fools any counter that ignores string state.', { w: 195, state: 'error', title: 'Nesting' }),
        ),
        { doc: 'error', pparse: 'error' },
      ),
      codeRef: { file: 'partial.py', highlightLines: [8, 11, 12, 13, 14] },
    },
    {
      id: 'so4-11',
      beat: 'recap',
      label: 'Render at value close',
      description:
        'Stream the tokens, close and parse each prefix, render each field as its value completes, and never mid-number.',
      metrics: { context: '300 / 300', cost: '0.6s' },
      scene: withStates(
        scene(
          sModel, sZone, sDocDone, sParse, sUiAll, sEt, sEp, sEr,
          note('r1', 30, 255, '1 · Tokens in, prefix grows.', { w: 205, title: 'Takeaway' }),
          note('r2', 30, 315, '2 · Close, parse, render completed values.', { w: 205, title: 'Takeaway' }),
          note('r3', 545, 130, '3 · Never render mid-number or mid-string.', { w: 200, title: 'Takeaway' }),
        ),
        { doc: 'success', ui: 'success', pparse: 'success' },
      ),
    },
  ],
};

/* ── l-so-5: Failures, retries, fallbacks ───────────────────────────────── */

const rApp = node('rect', 'app', 26, 180, 'app', { sublabel: 'live feature' });
const rModel = node('cloud', 'model', 160, 170, 'model', { sublabel: 'chat API' });
const rRaw = node('doc', 'raw', 315, 38, 'raw reply', { w: 180, h: 70, sublabel: '{"refund_days": "30"}' });
const rValid = node('diamond', 'valid', 345, 215, 'valid?', { w: 120, h: 90 });
const rStore = node('db', 'store', 600, 85, 'feature data', {});
const rQueue1 = node('list', 'queue', 585, 315, 'review queue', { w: 165, h: 90, sublabel: '1 item' });
const rPolicy = node('pill', 'policy', 360, 340, 'policy', { w: 135, sublabel: 'max 1 retry' });
const rEam = edge('e-am', 'app', 'model', {});
const rEmr = edge('e-mr', 'model', 'raw', { label: 'reply' });
const rErv = edge('e-rv', 'raw', 'valid', { label: 'check' });
const rEvs = edge('e-vs', 'valid', 'store', { label: 'accept', curve: -0.35 });
const rEvq = edge('e-vq', 'valid', 'queue', { label: 'fallback', dashed: true });
const rEvm = edge('e-vm', 'valid', 'model', { label: 'errors', dashed: true, curve: -0.45 });
const rEpl = edge('e-pl', 'policy', 'valid', { label: 'caps retries', dashed: true });

const failuresLesson: Lesson = {
  id: 'l-so-5',
  title: 'Failures, retries, fallbacks',
  minutes: 6,
  summary:
    'Failures need a policy: one structured retry with the validator errors, then a human-review fallback, with the retry budget and fallback rate on a dashboard.',
  code: [{ file: 'retry_policy.py', lang: 'python', source: RETRY_POLICY }],
  sources: [
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
    { title: 'Anthropic docs: Structured outputs', url: 'https://docs.claude.com/en/docs/build-with-claude/structured-outputs' },
  ],
  metricLabels: { turn: 'Model turns', toolCalls: null, context: null, cost: 'Risk' },
  steps: [
    {
      id: 'so5-1',
      beat: 'problem',
      label: 'One reply cannot crash it',
      description:
        'The feature is live and every model reply now feeds real pages. A policy for bad replies has to exist before the first one arrives.',
      metrics: { turn: 1, cost: '0%' },
      scene: withStates(
        scene(rApp, rModel, rRaw, rValid, rStore, rEam, rEmr, rErv, rEvs),
        { app: 'active', model: 'active', raw: 'accent', valid: 'accent' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [17, 19] },
    },
    {
      id: 'so5-2',
      beat: 'technique',
      label: 'Capture the exact failure',
      description:
        'The first bad reply fails validation with a precise message: refund_days, expected number, got string. Keep it. It is about to do work.',
      metrics: { turn: 1, cost: '0%' },
      scene: withStates(
        scene(
          rApp, rModel, rRaw, rValid, rStore, rEam, rEmr, rErv, rEvs,
          note('n1', 30, 285, 'The validator names the field and the expected type. Keep the message: it is about to do work.', { w: 220, state: 'accent', title: 'The asset' }),
        ),
        { valid: 'error', raw: 'error' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [12, 13, 14] },
    },
    {
      id: 'so5-3',
      beat: 'technique',
      label: 'Retry with the error attached',
      description:
        'The retry ships the schema and the error text back to the model. One more turn, one targeted fix, not a roll of the dice.',
      metrics: { turn: 2, cost: 'retry 1' },
      scene: withStates(
        scene(
          badge(rModel, 'model', 'retry 1'), rApp, rRaw, rValid, rStore, rEam, rEmr, rErv, rEvs, rEvm,
          token('t-err', 'errors', { on: 'e-vm', t: 0.5 }, { state: 'error' }),
        ),
        { model: 'accent', 'e-vm': 'active' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [24] },
    },
    {
      id: 'so5-4',
      beat: 'technique',
      label: 'Most retries land',
      description:
        'Given its own error report, the model usually fixes it in one shot: the second reply validates and the feature proceeds.',
      metrics: { turn: 2, cost: '0%' },
      scene: withStates(
        scene(
          badge(rModel, 'model', 'retry 1'), rApp, rRaw, rValid, rStore, rEam, rEmr, rErv, rEvs, rEvm,
          token('t-ok', 'valid', { on: 'e-vs', t: 0.5 }, { state: 'success' }),
        ),
        { valid: 'success', store: 'success', raw: 'dim', model: 'dim' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [22, 23] },
    },
    {
      id: 'so5-5',
      beat: 'technique',
      label: 'A budget caps the loop',
      description:
        'Policy: at most one retry per request. Each attempt re-bills the full prompt, so the cap is a spend decision. Set it deliberately.',
      metrics: { turn: 2, cost: 'retry 1' },
      scene: withStates(
        scene(
          rApp, rModel, rRaw, rValid, rStore, rPolicy, rEam, rEmr, rErv, rEvs, rEvm, rEpl,
          note('n2', 30, 285, 'Every retry re-sends the whole prompt. The cap is a spend decision, not a technical one.', { w: 220, state: 'accent', title: 'Budget' }),
        ),
        { policy: 'accent' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [17, 19] },
    },
    {
      id: 'so5-6',
      beat: 'case',
      label: 'Failure two: stop',
      description:
        'The retry comes back wrong in the same way. The budget is spent: retrying again is how incidents get expensive.',
      metrics: { turn: 3, cost: 'retry 2' },
      scene: withStates(
        scene(
          badge(rModel, 'model', 'retry 2: stop'), rApp, rRaw, rValid, rStore, rPolicy, rEam, rEmr, rErv, rEvs, rEvm, rEpl,
        ),
        { valid: 'error', raw: 'error', model: 'error' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [19, 26] },
    },
    {
      id: 'so5-7',
      beat: 'technique',
      label: 'Route to the fallback',
      description:
        'Out of budget, the raw output and its error go to a human review queue. The decision leaves the loop and becomes a ticket.',
      metrics: { turn: 3, cost: 'fallback' },
      scene: withStates(
        scene(
          badge(rModel, 'model', 'retry 2: stop'), rApp, rRaw, rValid, rStore, rPolicy, rQueue1, rEam, rEmr, rErv, rEvs, rEvm, rEpl, rEvq,
          token('t-q', 'route', { on: 'e-vq', t: 0.5 }, { state: 'accent' }),
        ),
        { queue: 'accent', 'e-vq': 'active' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [25, 26] },
    },
    {
      id: 'so5-8',
      beat: 'technique',
      label: 'The user never sees it',
      description:
        'While the queue holds the case, the user sees a calm partial answer. The fallback is a product surface, not a stack trace.',
      metrics: { turn: 3, cost: 'fallback' },
      scene: withStates(
        scene(
          badge(rModel, 'model', 'retry 2: stop'), rApp, rRaw, rValid, rStore, rPolicy, rQueue1, rEam, rEmr, rErv, rEvs, rEvm, rEpl, rEvq,
          note('n3', 490, 170, 'The user gets a graceful answer while the case waits. Fallback is a UX path, not an exception handler.', { w: 225, state: 'success', title: 'Degrade' }),
        ),
        { queue: 'success', app: 'success' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [26, 28] },
    },
    {
      id: 'so5-9',
      beat: 'insight',
      label: 'The budget is a cost control',
      description:
        'Two numbers run this policy: retry rate and fallback rate. Both belong on the dashboard next to latency, because both are money.',
      metrics: { turn: 3, cost: 'fallback' },
      scene: withStates(
        scene(
          rApp, rModel, rRaw, rValid, rStore, rPolicy, rQueue1, rEam, rEmr, rErv, rEvs, rEvm, rEpl, rEvq,
          note('n4', 30, 285, 'Retry rate says how often the schema misses; fallback rate says how often the loop gave up. Track both.', { w: 225, state: 'accent', title: 'Two dials' }),
        ),
        { policy: 'accent', store: 'dim', queue: 'dim' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [19, 24] },
    },
    {
      id: 'so5-10',
      beat: 'case',
      label: 'Silent fallbacks hide a fire',
      description:
        'Fallbacks are silent by design, which makes them dangerous. A creeping rate means the schema or prompt rotted. Alert before users notice.',
      metrics: { turn: 3, cost: '11%' },
      scene: withStates(
        scene(
          badge(rQueue1, 'queue', '12 items'), rApp, rModel, rRaw, rValid, rStore, rPolicy, rEam, rEmr, rErv, rEvs, rEvm, rEpl, rEvq,
          note('n5', 490, 170, 'Fallback rate crept from 2% to 11% overnight: a schema description drifted. The alert caught it before users did.', { w: 225, state: 'error', title: 'Creep' }),
        ),
        { queue: 'error', policy: 'error' },
      ),
      codeRef: { file: 'retry_policy.py', highlightLines: [28, 29] },
    },
    {
      id: 'so5-11',
      beat: 'recap',
      label: 'Fail with a plan',
      description:
        'Retry once with the error text, fall back to human review on the second failure, and watch both rates. The policy is part of the product.',
      metrics: { turn: 3, cost: '2%' },
      scene: withStates(
        scene(
          rApp, rModel, rRaw, rValid, rStore, rPolicy, rQueue1, rEam, rEmr, rErv, rEvs, rEvm, rEpl, rEvq,
          note('r1', 30, 270, '1 · One guided retry.', { w: 205, title: 'Takeaway' }),
          note('r2', 30, 330, '2 · Then the human review queue.', { w: 220, title: 'Takeaway' }),
          note('r3', 500, 250, '3 · Alert on retry and fallback rates.', { w: 215, title: 'Takeaway' }),
        ),
        { valid: 'success', store: 'success', queue: 'success' },
      ),
    },
  ],
};

/* ── l-so-6: Structured output vs tool calls ────────────────────────────── */

const dApp = node('rect', 'app', 26, 175, 'your app', { sublabel: 'owns everything' });
const dDoor = node('diamond', 'door', 195, 170, 'which door?', { w: 130, h: 95 });
const dZone1 = zone('z-data', 390, 22, 360, 135, 'DOOR 1: DATA. NO SIDE EFFECTS');
const dDataP = node('pill', 'data-p', 415, 55, 'structured output', { w: 155, sublabel: 'schema in prompt' });
const dData = node('doc', 'data', 635, 45, 'data', { w: 105, h: 72, sublabel: '{"days": 30}' });
const dDataBad = node('doc', 'data', 635, 45, 'data', { w: 105, h: 72, sublabel: '{"action": "delete"}' });
const dZone2 = zone('z-act', 390, 283, 360, 135, 'DOOR 2: ACTIONS');
const dActP = node('pill', 'act-p', 415, 318, 'tool call', { w: 155, sublabel: 'name + args' });
const dAct = node('list', 'act', 635, 305, 'your runtime', { w: 110, h: 85, sublabel: 'refund_order()' });
const dEad = edge('e-ad', 'app', 'door', {});
const dEd1 = edge('e-d1', 'door', 'data-p', { label: 'facts', curve: -0.2 });
const dEd2 = edge('e-d2', 'door', 'act-p', { label: 'acts', curve: 0.2 });
const dEdd = edge('e-dd', 'data-p', 'data', {});
const dEa = edge('e-aa', 'act-p', 'act', {});
const dEl = edge('e-loop', 'act', 'door', { label: 'result: next decision', dashed: true, curve: 0.35 });

const doorsLesson: Lesson = {
  id: 'l-so-6',
  title: 'Structured output vs tool calls',
  minutes: 6,
  summary:
    'Structured output returns data your code acts on; tool calls request actions your runtime executes. Ownership of the consequence picks the door.',
  code: [{ file: 'two_doors.py', lang: 'python', source: TWO_DOORS }],
  sources: [
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
    { title: 'Anthropic docs: Structured outputs', url: 'https://docs.claude.com/en/docs/build-with-claude/structured-outputs' },
  ],
  metricLabels: { turn: 'Turns', toolCalls: 'Tool calls', context: null, cost: null },
  steps: [
    {
      id: 'so6-1',
      beat: 'problem',
      label: 'Explain it, then book it',
      description:
        'The assistant explains policy all day and occasionally books a refund. One interface cannot be both a fact sheet and an actuator.',
      metrics: { turn: 1, toolCalls: 0 },
      scene: withStates(
        scene(
          dApp, dDoor, dEad,
          note('n1', 30, 40, 'One assistant, two needs: explain the refund policy, and sometimes execute the refund.', { w: 215, state: 'accent', title: 'Two needs' }),
        ),
        { app: 'active', door: 'accent' },
      ),
    },
    {
      id: 'so6-2',
      beat: 'technique',
      label: 'Door 1: return data',
      description:
        'Structured output is the data door: schema in the prompt, JSON out, turn over. The model cannot do anything. It can only say things.',
      metrics: { turn: 1, toolCalls: 0 },
      scene: withStates(
        scene(
          dApp, dDoor, dZone1, dDataP, dData, dEad, dEd1, dEdd,
          token('t-dat', 'data', { on: 'e-dd', t: 0.5 }, { state: 'accent' }),
        ),
        { 'z-data': 'accent', 'data-p': 'accent', data: 'accent', door: 'active' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [15, 16, 24] },
    },
    {
      id: 'so6-3',
      beat: 'technique',
      label: 'Your code stays in charge',
      description:
        'With data, your code decides what happens next: what to render, what to store, what to refuse. The model holds no exec button.',
      metrics: { turn: 1, toolCalls: 0 },
      scene: withStates(
        scene(
          dApp, dDoor, dZone1, dDataP, dData, dEad, dEd1, dEdd,
          note('n2', 30, 300, 'Pricing, permissions, audit: your code executes every consequence, not the model.', { w: 215, state: 'accent', title: 'In charge' }),
        ),
        { data: 'success', app: 'accent', door: 'dim' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [20, 21, 23, 24] },
    },
    {
      id: 'so6-4',
      beat: 'technique',
      label: 'Door 2: request an action',
      description:
        'A tool call is the action door: the model names a function and fills its arguments, and your runtime executes it for real.',
      metrics: { turn: 2, toolCalls: 1 },
      scene: withStates(
        scene(
          dApp, dDoor, dZone1, dDataP, dData, dZone2, dActP, dAct, dEad, dEd1, dEdd, dEd2, dEa,
          token('t-act', 'action', { on: 'e-aa', t: 0.5 }, { state: 'accent' }),
        ),
        { 'z-act': 'accent', 'act-p': 'accent', act: 'accent', door: 'active' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [17, 18, 27] },
    },
    {
      id: 'so6-5',
      beat: 'technique',
      label: 'The result loops back',
      description:
        'The tool result returns to the model so it can decide the next step. That loop is the agent loop: powerful, and pricier per turn.',
      metrics: { turn: 3, toolCalls: 1 },
      scene: withStates(
        scene(
          dApp, dDoor, dZone1, dDataP, dData, dZone2, dActP, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          token('t-res', 'result', { on: 'e-loop', t: 0.5 }, { state: 'accent' }),
        ),
        { 'e-loop': 'active', door: 'active', act: 'active' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [27, 29, 30] },
    },
    {
      id: 'so6-6',
      beat: 'insight',
      label: 'Who owns the consequence?',
      description:
        'The test is ownership: if your code must own the consequence, take data. If the model should choose the action, hand it the tool.',
      metrics: { turn: 3, toolCalls: 1 },
      scene: withStates(
        scene(
          dApp, dDoor, dZone1, dDataP, dData, dZone2, dActP, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          note('n3', 350, 140, 'The ownership test: facts and formats = data door. Choosing which action, and when = action door.', { w: 220, state: 'accent', title: 'The test' }),
        ),
        { door: 'accent' },
      ),
    },
    {
      id: 'so6-7',
      beat: 'technique',
      label: 'Both doors speak schema',
      description:
        'A tool input_schema is the same JSON Schema discipline: types, required, enum. Learning one contract format buys both doors.',
      metrics: { turn: 3, toolCalls: 1 },
      scene: withStates(
        scene(
          badge(dDataP, 'data-p', 'schema'), badge(dActP, 'act-p', 'schema'), dApp, dDoor, dZone1, dData, dZone2, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          note('n4', 30, 40, 'A tool input_schema is the same JSON Schema: types, required, enum. One discipline, two doors.', { w: 215, state: 'accent', title: 'One format' }),
        ),
        { 'data-p': 'accent', 'act-p': 'accent' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [7, 8, 9, 10] },
    },
    {
      id: 'so6-8',
      beat: 'case',
      label: 'Tool call for a known fact',
      description:
        'Let the model call get_policy for a fact you already hold and you paid a turn for nothing. Tools are for capabilities, not lookup.',
      metrics: { turn: 4, toolCalls: 2 },
      scene: withStates(
        scene(
          badge(dDataP, 'data-p', 'schema'), badge(dActP, 'act-p', 'schema'), dApp, dDoor, dZone1, dData, dZone2, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          note('n5', 30, 300, 'The model spent a turn calling get_policy for text you could have pasted into the prompt.', { w: 215, state: 'error', title: 'Wasted turn' }),
        ),
        { 'act-p': 'error', door: 'error', 'e-loop': 'error' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [14, 15] },
    },
    {
      id: 'so6-9',
      beat: 'case',
      label: 'Data fields smuggle actions',
      description:
        'Structured output cannot execute anything, unless your code blindly acts on a field named action. The data door is safe while your executor stays gated.',
      metrics: { turn: 4, toolCalls: 2 },
      scene: withStates(
        scene(
          badge(dDataP, 'data-p', 'schema'), badge(dActP, 'act-p', 'schema'), dApp, dDoor, dZone1, dDataBad, dZone2, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          note('n6', 350, 140, 'A field named action is still data, until your code executes it. Gate every execution.', { w: 220, state: 'error', title: 'Smuggled' }),
        ),
        { data: 'error', 'data-p': 'error' },
      ),
      codeRef: { file: 'two_doors.py', highlightLines: [25, 26, 27] },
    },
    {
      id: 'so6-10',
      beat: 'insight',
      label: 'Most systems use both',
      description:
        'Real systems combine them: tool calls gather the facts, then one structured reply delivers the answer in typed form. Same schemas, same validators.',
      metrics: { turn: 4, toolCalls: 2 },
      scene: withStates(
        scene(
          badge(dDataP, 'data-p', 'schema'), badge(dActP, 'act-p', 'schema'), dApp, dDoor, dZone1, dData, dZone2, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          note('n7', 30, 40, 'Most systems use both: tool calls to gather, structured output to answer. One validation discipline.', { w: 215, state: 'accent', title: 'Hallway' }),
        ),
        { 'data-p': 'success', 'act-p': 'success', door: 'success', data: 'success', act: 'success' },
      ),
    },
    {
      id: 'so6-11',
      beat: 'recap',
      label: 'Pick the door deliberately',
      description:
        'Data door when your code owns the consequence, action door when the model should choose, and both doors speak JSON Schema.',
      metrics: { turn: 4, toolCalls: 2 },
      scene: withStates(
        scene(
          badge(dDataP, 'data-p', 'schema'), badge(dActP, 'act-p', 'schema'), dApp, dDoor, dZone1, dData, dZone2, dAct, dEad, dEd1, dEdd, dEd2, dEa, dEl,
          note('r1', 30, 260, '1 · Data: your code acts.', { w: 160, title: 'Takeaway' }),
          note('r2', 30, 320, '2 · Action: model chooses.', { w: 165, title: 'Takeaway' }),
          note('r3', 30, 380, '3 · Same schema discipline.', { w: 165, title: 'Takeaway' }),
        ),
        { door: 'success', app: 'success' },
      ),
    },
  ],
};

/* ── l-so-7: The typed pipeline ─────────────────────────────────────────── */

const tUser = node('user', 'user', 26, 185, 'user', { sublabel: 'asks' });
const tApp = node('rect', 'app', 130, 175, 'app', { sublabel: 'your service' });
const tSchema = node('doc', 'schema', 130, 38, 'schema', { w: 160, h: 62, sublabel: 'single source' });
const tTypeH = node('doc', 'type', 325, 38, 'RefundDecision', { w: 170, h: 62, sublabel: 'hand-written' });
const tTypeG = node('doc', 'type', 325, 38, 'RefundDecision', { w: 170, h: 62, sublabel: 'generated type' });
const tModel = node('cloud', 'model', 330, 150, 'model', {});
const tRaw = node('doc', 'raw', 520, 38, 'raw reply', { w: 150, h: 62, sublabel: '"```json"' });
const tRawBad = node('doc', 'raw', 520, 38, 'raw reply', { w: 150, h: 62, sublabel: '{"refundDays": 30}' });
const tValid = node('diamond', 'valid', 520, 150, 'valid?', { w: 115, h: 85 });
const tTyped = node('pill', 'typed', 515, 285, 'typed data', { w: 135, sublabel: 'RefundDecision' });
const tStore = node('db', 'store', 675, 280, 'storage', { w: 70 });
const tZone = zone('z-ctx', 115, 20, 400, 98, 'CONTEXT: SCHEMA IN PROMPT');
const tEus = edge('e-us', 'user', 'app', {});
const tEgen = edge('e-gen', 'schema', 'type', { label: 'codegen' });
const tEimp = edge('e-imp', 'type', 'app', { label: 'import', dashed: true, curve: -0.25 });
const tEas = edge('e-as', 'app', 'model', { label: 'prompt + schema' });
const tEmr = edge('e-mr', 'model', 'raw', { label: 'reply' });
const tErv = edge('e-rv', 'raw', 'valid', { label: 'check' });
const tEvt = edge('e-vt', 'valid', 'typed', { label: 'parsed.data' });
const tEts = edge('e-ts', 'typed', 'store', { label: 'insert' });
const tEvf = edge('e-vf', 'valid', 'model', { label: 'retry', dashed: true, curve: 0.3 });

const typedLesson: Lesson = {
  id: 'l-so-7',
  title: 'The typed pipeline',
  minutes: 6,
  summary:
    'One schema drives everything: codegen derives the static type, the validator guards the runtime boundary, and validated data becomes the domain model that flows to storage.',
  code: [{ file: 'pipeline.ts', lang: 'ts', source: PIPELINE }],
  sources: [
    { title: 'Zod: Schema validation for TypeScript', url: 'https://zod.dev' },
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
    { title: 'JSON Schema: Getting started', url: 'https://json-schema.org/learn/getting-started-step-by-step' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Artifacts', cost: 'Incidents' },
  steps: [
    {
      id: 'so7-1',
      beat: 'problem',
      label: 'Four artifacts, drifting',
      description:
        'The schema lives in the prompt, a hand-written interface lives in the code, and last quarter someone renamed a field in one of them. Drift is the default.',
      metrics: { context: 'schema', cost: 1 },
      scene: withStates(
        scene(
          tSchema, tTypeH,
          note('n1', 60, 300, 'The prompt says refund_days; the hand-written interface says refundDays. Drift is the default.', { w: 225, state: 'error', title: 'Drift' }),
        ),
        { schema: 'accent', type: 'error' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [4, 5, 9] },
    },
    {
      id: 'so7-2',
      beat: 'technique',
      label: 'One schema, derived type',
      description:
        'One artifact declares the shape: the schema object. Everything else is derived from it, starting with the editor type.',
      metrics: { context: 'schema', cost: 1 },
      scene: withStates(
        scene(tSchema, tTypeG, tZone, tEgen),
        { 'z-ctx': 'accent', schema: 'success', type: 'accent', 'e-gen': 'active' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [5, 9, 12] },
    },
    {
      id: 'so7-3',
      beat: 'technique',
      label: 'Codegen derives the type',
      description:
        'The type is derived from the schema, never hand-written. Renames propagate at compile time because there is exactly one source of truth.',
      metrics: { context: 'schema', cost: 1 },
      scene: withStates(
        scene(tSchema, tTypeG, tZone, tEgen, tEimp, tApp),
        { type: 'accent', 'e-gen': 'success', 'e-imp': 'active' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [11, 12] },
    },
    {
      id: 'so7-4',
      beat: 'technique',
      label: 'Runtime still validates',
      description:
        'The generated type is compile-time only: bytes from the network are still unknown. The validator runs at the boundary, on every reply.',
      metrics: { context: 'schema', cost: 1 },
      scene: withStates(
        scene(tSchema, tTypeG, tZone, tEgen, tEimp, tApp, tValid),
        { valid: 'accent', type: 'dim' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [14, 16, 17] },
    },
    {
      id: 'so7-5',
      beat: 'technique',
      label: 'End to end: the request',
      description:
        'The full chain at runtime: the user asks, the app assembles the prompt with the schema inside, and sends it.',
      metrics: { context: 'prompt', cost: 1 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tUser, tApp, tModel, tValid, tEus, tEas,
          token('t-req', 'prompt', { on: 'e-as', t: 0.5 }, { state: 'accent' }),
        ),
        { user: 'active', app: 'active', 'e-as': 'active' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [1, 2, 5] },
    },
    {
      id: 'so7-6',
      beat: 'technique',
      label: 'End to end: the reply',
      description:
        'The model writes JSON against the contract it was shown. The raw bytes arrive fenced and untrusted.',
      metrics: { context: 'prompt', cost: 1 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tUser, tApp, tModel, tRaw, tValid, tEus, tEas, tEmr,
          token('t-j', 'JSON', { on: 'e-mr', t: 0.5 }, { state: 'accent' }),
        ),
        { model: 'active', raw: 'accent' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [16, 29] },
    },
    {
      id: 'so7-7',
      beat: 'technique',
      label: 'End to end: the gate',
      description:
        'The gate runs stripFences, JSON.parse, safeParse: one boundary where unknown becomes known or fails with precise errors.',
      metrics: { context: 'prompt', cost: 1 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tUser, tApp, tModel, tRaw, tValid, tEus, tEas, tEmr, tErv, tEvf,
          token('t-v', 'check', { on: 'e-rv', t: 0.6 }),
        ),
        { valid: 'active', 'e-rv': 'active' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [17, 18, 20, 21, 22, 23] },
    },
    {
      id: 'so7-8',
      beat: 'technique',
      label: 'End to end: typed and stored',
      description:
        'Validated data becomes the domain type and flows into storage. Downstream code never re-checks a single field.',
      metrics: { context: 'done', cost: 1 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tUser, tApp, tModel, tRaw, tValid, tTyped, tStore,
          tEus, tEas, tEmr, tErv, tEvf, tEvt, tEts,
          token('t-d', 'typed', { on: 'e-ts', t: 0.5 }, { state: 'success' }),
        ),
        { valid: 'success', typed: 'success', store: 'success', user: 'success' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [25] },
    },
    {
      id: 'so7-9',
      beat: 'case',
      label: 'Rename without codegen',
      description:
        'Rename a field in the schema and forget codegen: the stale type now disagrees with the schema, and a CI build fails loudly instead of production quietly.',
      metrics: { context: 'schema', cost: 1 },
      scene: withStates(
        scene(
          badge(tTypeG, 'type', 'stale'), tSchema, tZone, tEgen, tEimp, tApp, tValid, tTyped, tStore, tEts,
          note('n4', 60, 300, 'A rename without regen: the stale type fails the build in CI. Cheap, visible, fixed before deploy.', { w: 225, state: 'error', title: 'CI catch' }),
        ),
        { type: 'error', 'e-gen': 'error' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [12] },
    },
    {
      id: 'so7-10',
      beat: 'case',
      label: 'Drift at runtime',
      description:
        'A provider changes field casing overnight: the generated type still says refund_days. Types cannot catch it; the runtime validator is the tripwire.',
      metrics: { context: 'runtime', cost: 2 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tApp, tModel, tRawBad, tValid, tTyped, tStore, tEas, tEmr, tErv, tEvt, tEts,
          note('n5', 320, 330, 'The provider starts camelCasing fields: the generated type is a lie; the validator is the tripwire.', { w: 190, state: 'error', title: 'Runtime drift' }),
        ),
        { raw: 'error', valid: 'error' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [17, 18] },
    },
    {
      id: 'so7-11',
      beat: 'insight',
      label: 'Four artifacts, one truth',
      description:
        'The schema is the contract, the type is its shadow in the editor, the validator is its shadow at runtime, and the domain model is what your logic consumes.',
      metrics: { context: 'four', cost: 2 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tApp, tModel, tRaw, tValid, tTyped, tStore, tEas, tEmr, tErv, tEvt, tEts,
          note('n6', 320, 330, 'Four artifacts, one truth: schema (contract), generated type (editor), validator (runtime), domain model (logic).', { w: 190, state: 'accent', title: 'One truth' }),
        ),
        { schema: 'accent', type: 'accent', valid: 'accent', typed: 'accent' },
      ),
      codeRef: { file: 'pipeline.ts', highlightLines: [5, 12, 17, 25] },
    },
    {
      id: 'so7-12',
      beat: 'recap',
      label: 'The pipeline is the product',
      description:
        'One schema drives the prompt, the type and the validator; validated data becomes the domain model that flows to storage. That is the whole pipeline.',
      metrics: { context: 'done', cost: 0 },
      scene: withStates(
        scene(
          tSchema, tTypeG, tZone, tEgen, tEimp, tApp, tModel, tRaw, tValid, tTyped, tStore, tEas, tEmr, tErv, tEvt, tEts,
          note('r1', 60, 300, '1 · One schema rules all.', { w: 200, title: 'Takeaway' }),
          note('r2', 60, 360, '2 · Validate at the boundary, then trust.', { w: 220, title: 'Takeaway' }),
          note('r3', 320, 330, '3 · Typed data flows to storage.', { w: 185, title: 'Takeaway' }),
        ),
        { store: 'success', typed: 'success', valid: 'success', schema: 'success' },
      ),
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-so-prod',
  title: 'In Production',
  blurb: 'Streaming, failure handling, and when to reach for tool calls instead.',
  lessons: [streamingLesson, failuresLesson, doorsLesson, typedLesson],
};
