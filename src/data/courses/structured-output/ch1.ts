/**
 * Chapter 1 — From Prose to Data. Free text is an interface for humans,
 * not for programs: the same question returns different wordings every
 * run, a schema is the contract that stops the drift, and the pipeline
 * parse -> validate -> repair turns raw replies into trusted data.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const PROSE_PARSE = `# prose_parse.py -- the fragile way: regex over free text.
# The pipeline needs one number; the model keeps writing sentences.
import re

ANSWERS = [
    "We offer a 30-day refund window for all orders.",      # launch wording
    "Refunds: you have 30 days from the purchase date.",    # prompt tweak v2
    "You get a full month (30 days) to change your mind.",  # tweak v3
    "Customers may return items within thirty days.",       # v4: spelled out
]

DAYS_RE = re.compile(r"(\\d+)\\s*-?\\s*days?", re.I)   # the whole "parser"

def extract_days(answer):
    m = DAYS_RE.search(answer)
    return int(m.group(1)) if m else None       # None = integration bug

for i, text in enumerate(ANSWERS, 1):
    print(f"run {i}: days={extract_days(text)}")
# run 1: days=30    run 2: days=30    run 3: days=30    run 4: days=None
`;

const CONTRACT = `# contract.py -- the schema is the spec you ship, not a comment you keep
import json

SCHEMA = {
    "type": "object",
    "properties": {
        "refund_days": {
            "type": "number",
            "description": "Whole days after purchase. 30, never 'a month'.",
        },
        "eligible": {"type": "boolean"},
        "currency": {"enum": ["USD", "EUR"]},
    },
    "required": ["refund_days", "eligible"],
}

PROMPT = (
    "Decide the refund window for order #8123.\\n"
    "Reply with JSON matching exactly this schema:\\n"
    + json.dumps(SCHEMA, indent=2)
)

# the reply is a filled form now -- same keys, same types, every run
REPLY = '{"refund_days": 30, "eligible": true, "currency": "USD"}'
doc = json.loads(REPLY)
print(sorted(doc), "currency ok:", doc["currency"] in SCHEMA["properties"]["currency"]["enum"])
`;

const REPAIR = `# repair.py -- parse, validate, and repair with the validator's message
import json, re

SCHEMA = {"refund_days": "number", "eligible": "boolean"}

def mock_model(prompt):
    # deterministic stand-in: broken first try, fixed after feedback
    if "expected number" in prompt:
        return '{"refund_days": 30, "eligible": true}'
    return '\`\`\`json\\n{"refund_days": "30", "eligible": true,}\\n\`\`\`'

def parse(text):
    text = re.sub(r"^\`\`\`(json)?\\s*|\\s*\`\`\`$", "", text.strip()).strip()
    text = re.sub(r",\\s*([}\\]])", r"\\1", text)     # tolerate trailing commas
    return json.loads(text)

def validate(doc):
    errs = []
    if "refund_days" not in doc:
        return ["missing required field: refund_days"]
    if not isinstance(doc["refund_days"], (int, float)):
        errs.append("refund_days: expected number, got "
                    + type(doc["refund_days"]).__name__)
    return errs

prompt = "Decide the refund window for order #8123. JSON only."
for attempt in range(1, 3):
    doc = parse(mock_model(prompt))
    errs = validate(doc)
    print(f"attempt {attempt}: {errs or 'valid'}")
    if not errs:
        break
    prompt += f"\\nValidation failed: {errs}. Return corrected JSON only."
`;

/* ── l-so-1: Why prose breaks pipelines ─────────────────────────────────── */

const aAsk = node('user', 'asker', 26, 180, 'feature', { sublabel: 'needs a number' });
const aModel = node('cloud', 'model', 130, 170, 'model', { sublabel: 'chat API' });
const aZone = zone('z-prose', 285, 20, 220, 375, 'THE INTERFACE: PROSE');
const aA1 = node('doc', 'ans1', 310, 42, 'run A', { w: 170, h: 64, sublabel: '"30-day refund window"' });
const aA2 = node('doc', 'ans2', 310, 170, 'run B', { w: 170, h: 64, sublabel: '"30 days from purchase"' });
const aA3 = node('doc', 'ans3', 310, 298, 'run C', { w: 170, h: 64, sublabel: '"thirty days" spelled out' });
const aA1New = node('doc', 'ans1', 310, 42, 'run A', { w: 170, h: 64, sublabel: '"a 4-week window"' });
const aParse = node('pill', 'regex', 555, 168, 'regex parse', { w: 108, sublabel: 'digits + days' });
const aFlow = node('db', 'flow', 676, 160, 'workflow', { w: 70, sublabel: 'days: 30' });
const aEq = edge('e-q', 'asker', 'model', { label: 'question' });
const aEa1 = edge('e-a1', 'model', 'ans1', { curve: -0.3 });
const aEa2 = edge('e-a2', 'model', 'ans2', {});
const aEa3 = edge('e-a3', 'model', 'ans3', { curve: 0.3 });
const aEp1 = edge('e-p1', 'ans1', 'regex', { curve: -0.25 });
const aEp2 = edge('e-p2', 'ans2', 'regex', {});
const aEp3 = edge('e-p3', 'ans3', 'regex', { curve: 0.25 });
const aEout = edge('e-out', 'regex', 'flow', { label: 'days: ?' });

const proseLesson: Lesson = {
  id: 'l-so-1',
  title: 'Why prose breaks pipelines',
  minutes: 6,
  summary:
    'Prose is an interface for humans, not programs: the same question returns different wordings every run, so any parser built on patterns eventually fails on a rephrase.',
  code: [{ file: 'prose_parse.py', lang: 'python', source: PROSE_PARSE }],
  sources: [
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
    { title: 'Anthropic docs: Structured outputs', url: 'https://docs.claude.com/en/docs/build-with-claude/structured-outputs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Prompt', cost: 'Parses failed' },
  steps: [
    {
      id: 'so1-1',
      beat: 'problem',
      label: 'One question, one answer',
      description:
        'The feature asks the model one question and gets a perfectly good English sentence back. For a human that is the answer; for the next function in the pipeline it is just text.',
      metrics: { context: '58 ch', cost: 0 },
      scene: withStates(
        scene(
          aAsk, aModel, aA1, aEq, aEa1,
          token('t-ans', 'answer', { on: 'e-a1', t: 0.55 }, { state: 'accent' }),
        ),
        { asker: 'active', model: 'active', 'e-q': 'active', ans1: 'accent' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [5, 6] },
    },
    {
      id: 'so1-2',
      beat: 'problem',
      label: 'Three runs, three wordings',
      description:
        'Run the same prompt three times and you get three valid sentences carrying the same fact in different clothes. Humans adapt instantly; a parser cannot.',
      metrics: { context: '58 ch', cost: 0 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1, aA2, aA3, aEq, aEa1, aEa2, aEa3,
          token('t-ans', 'answer', { on: 'e-a2', t: 0.55 }, { state: 'accent' }),
          note('n1', 30, 320, 'Same prompt, three runs: the fact holds, the wording drifts every time.', { w: 210, title: 'Drift' }),
        ),
        { 'z-prose': 'accent', ans2: 'accent' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'so1-3',
      beat: 'technique',
      label: 'Regex grabs the digits',
      description:
        'The parser reaches for the classic tool: grab the digits before the word days. On run A it works, and the number 30 flows downstream.',
      metrics: { context: '58 ch', cost: 0 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1, aA2, aA3, aParse, aFlow, aEq, aEp1, aEp2, aEp3, aEout,
          token('t-30', '30', { on: 'e-out', t: 0.5 }, { state: 'success' }),
        ),
        { ans1: 'active', 'e-p1': 'active', regex: 'accent', 'e-out': 'active' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [12, 14, 15, 16] },
    },
    {
      id: 'so1-4',
      beat: 'technique',
      label: 'Run B still matches',
      description:
        'Run B phrases it as 30 days from purchase. The regex survives rephrasing as long as the digits-and-days pattern holds.',
      metrics: { context: '58 ch', cost: 0 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1, aA2, aA3, aParse, aFlow, aEq, aEp1, aEp2, aEp3, aEout,
          token('t-30', '30', { on: 'e-out', t: 0.85 }, { state: 'success' }),
        ),
        { ans1: 'dim', ans2: 'active', 'e-p2': 'active', regex: 'success' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [7, 12] },
    },
    {
      id: 'so1-5',
      beat: 'technique',
      label: 'Run C breaks it',
      description:
        'Run C spells the number out: within thirty days. No digits, no match, and the parser hands the workflow a null it does not know how to use.',
      metrics: { context: '58 ch', cost: 1 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1, aA2, aA3, aParse, aFlow, aEq, aEp1, aEp2, aEp3, aEout,
          token('t-null', 'null', { on: 'e-out', t: 0.5 }, { state: 'error' }),
          note('n2', 545, 40, 'No digits, no match: "thirty" beats the regex and the parser returns null.', { w: 200, state: 'error', title: 'Miss' }),
        ),
        { ans3: 'active', 'e-p3': 'active', regex: 'error', 'e-out': 'error' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [9, 16] },
    },
    {
      id: 'so1-6',
      beat: 'technique',
      label: 'Patch with a fallback',
      description:
        'Add a substring fallback, a word-to-number map, another special case. The parser grows a branch per phrasing, and the model invents phrasings faster than you patch them.',
      metrics: { context: '58 ch', cost: 1 },
      scene: withStates(
        scene(
          badge(aParse, 'regex', 'v2'), aAsk, aModel, aZone, aA1, aA2, aA3, aFlow, aEq, aEp1, aEp2, aEp3, aEout,
          token('t-null', 'null', { on: 'e-out', t: 0.8 }, { state: 'error' }),
          note('n3', 30, 320, 'Each fallback patches one phrasing. The parser is becoming a pile of special cases.', { w: 215, state: 'error', title: 'Branches' }),
        ),
        { ans3: 'dim', 'e-p3': 'error', regex: 'active' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [14, 15, 16] },
    },
    {
      id: 'so1-7',
      beat: 'case',
      label: 'The wording change ships',
      description:
        'Marketing asks the prompt to sound friendlier. The new answer says a 4-week window with no digits anywhere, and every branch of the parser fails on the same day.',
      metrics: { context: '58 ch', cost: 3 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1New, aA2, aA3, aParse, aFlow, aEq, aEp1, aEp2, aEp3, aEout,
          note('n4', 30, 320, 'A prompt tweak for friendliness shipped, and every branch of the parser failed the same day.', { w: 220, state: 'error', title: 'Format change' }),
        ),
        { ans1: 'error', ans2: 'error', ans3: 'error', regex: 'error', 'e-out': 'error' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [9, 18, 19] },
    },
    {
      id: 'so1-8',
      beat: 'case',
      label: 'The bug reaches production',
      description:
        'Downstream the workflow finds days=null, skips the write, and the dashboards go flat. No error was thrown anywhere; the pipeline just quietly starved.',
      metrics: { context: '58 ch', cost: 3 },
      scene: withStates(
        scene(
          badge(aFlow, 'flow', '0 rows'), aAsk, aModel, aZone, aA1New, aA2, aA3, aParse, aEq, aEp1, aEp2, aEp3, aEout,
          note('n5', 545, 40, 'days=null downstream: nothing writes, nothing throws. The pipeline quietly starves.', { w: 200, state: 'error', title: 'Outage' }),
        ),
        { flow: 'error', asker: 'error', regex: 'error' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [16, 19, 20] },
    },
    {
      id: 'so1-9',
      beat: 'insight',
      label: 'The interface was the bug',
      description:
        'Step back: the wording drift is normal model behavior. The defect is the interface, because free text sits between two programs that needed a shared shape.',
      metrics: { context: '58 ch', cost: 3 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1New, aA2, aA3, aParse, aFlow, aEq, aEp1, aEp2, aEp3, aEout,
          note('n6', 545, 40, 'The model did nothing wrong. You asked for prose when the code needed data.', { w: 200, state: 'accent', title: 'No villain' }),
        ),
        { ans1: 'dim', ans2: 'dim', ans3: 'dim', regex: 'dim', model: 'dim', asker: 'accent' },
      ),
      codeRef: { file: 'prose_parse.py', highlightLines: [1, 2] },
    },
    {
      id: 'so1-10',
      beat: 'insight',
      label: 'Ask for a shape instead',
      description:
        'The fix is to stop scraping prose: declare the fields you need once, refund_days and eligible, and require every reply to be that shape. That declaration is the next lesson.',
      metrics: { context: '+schema', cost: 3 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1New, aA2, aA3, aParse, aFlow, aEq,
          node('doc', 'schema', 550, 55, 'schema', { w: 120, h: 85, sublabel: 'refund_days: 30', state: 'accent' }),
          note('n7', 30, 320, 'Declare the fields once and make every reply fill that form. That contract is lesson 2.', { w: 215, state: 'accent', title: 'The turn' }),
        ),
        { asker: 'accent', ans1: 'dim', ans2: 'dim', ans3: 'dim', regex: 'dim' },
      ),
    },
    {
      id: 'so1-11',
      beat: 'recap',
      label: 'Prose is not an interface',
      description:
        'Free text forces every consumer to guess. Name the fields, require them, and the guesswork moves into a contract you can enforce. That is lesson 2.',
      metrics: { context: 'prompt + schema', cost: 0 },
      scene: withStates(
        scene(
          aAsk, aModel, aZone, aA1New, aA2, aA3, aParse, aFlow, aEq,
          node('doc', 'schema', 550, 55, 'schema', { w: 120, h: 85, sublabel: 'refund_days: 30', state: 'success' }),
          note('r1', 30, 300, '1 · Rephrasing is guaranteed, not an edge case.', { w: 205, title: 'Takeaway' }),
          note('r2', 30, 365, '2 · Scrapers grow a branch per phrasing, then die on the next tweak.', { w: 220, title: 'Takeaway' }),
          note('r3', 545, 290, '3 · Contract the shape, not the wording.', { w: 190, title: 'Takeaway' }),
        ),
        { flow: 'accent', asker: 'accent' },
      ),
    },
  ],
};

/* ── l-so-2: A schema is a contract ─────────────────────────────────────── */

const cSchemaStart = node('doc', 'schema', 35, 95, 'JSON Schema', { w: 205, h: 175, sublabel: 'fields we need' });
const cSchemaType = node('doc', 'schema', 35, 95, 'JSON Schema', { w: 205, h: 175, sublabel: '"type": "object"' });
const cSchemaProps = node('doc', 'schema', 35, 95, 'JSON Schema', { w: 205, h: 175, sublabel: '+ refund_days · eligible', badge: '2 props' });
const cSchemaReq = node('doc', 'schema', 35, 95, 'JSON Schema', { w: 205, h: 175, sublabel: '+ required: both fields', badge: '2 required' });
const cSchemaEnum = node('doc', 'schema', 35, 95, 'JSON Schema', { w: 205, h: 175, sublabel: '+ currency: USD | EUR', badge: '3 props' });
const cSchemaDesc = node('doc', 'schema', 35, 95, 'JSON Schema', { w: 205, h: 175, sublabel: 'desc: "whole days"', badge: 'ready' });
const cModel = node('cloud', 'model', 320, 180, 'model', { sublabel: 'fills the form' });
const cReplyJson = node('doc', 'reply', 475, 42, 'reply', { w: 180, h: 72, sublabel: '{"refund_days": 30, ...}' });
const cReplyStr = node('doc', 'reply', 475, 42, 'reply', { w: 180, h: 72, sublabel: '{"refund_days": "30"}' });
const cReplyMiss = node('doc', 'reply', 475, 42, 'reply', { w: 180, h: 72, sublabel: '{"refund_days": 30}' });
const cValid = node('diamond', 'valid', 485, 235, 'valid?', { w: 120, h: 90 });
const cStore = node('db', 'store', 666, 105, 'feature data', { w: 82, sublabel: 'typed rows' });
const cZone = zone('z-ctx', 20, 30, 400, 305, 'CONTEXT: CONTRACT IN PROMPT');
const cEs = edge('e-sr', 'schema', 'model', { label: 'rides along' });
const cEm = edge('e-mr', 'model', 'reply', { label: 'JSON' });
const cEr = edge('e-rv', 'reply', 'valid', { label: 'check' });
const cEv = edge('e-vs', 'valid', 'store', { label: 'accept', curve: -0.35 });
const cEj = edge('e-rej', 'valid', 'model', { label: 'reject', dashed: true, curve: 0.4 });

const contractLesson: Lesson = {
  id: 'l-so-2',
  title: 'A schema is a contract',
  minutes: 7,
  summary:
    'A JSON Schema is a contract: type, properties, required, enum and descriptions. One text guides the model and drives the validator, so nothing can drift.',
  code: [{ file: 'contract.py', lang: 'python', source: CONTRACT }],
  sources: [
    { title: 'JSON Schema: Getting started', url: 'https://json-schema.org/learn/getting-started-step-by-step' },
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Contract', cost: 'Rejected' },
  steps: [
    {
      id: 'so2-1',
      beat: 'problem',
      label: 'Name the fields first',
      description:
        'Start from the consumer, not the model: the workflow needs refund_days and eligible, so those two names go on paper before anything is prompted.',
      metrics: { context: '2 fields', cost: 0 },
      scene: withStates(
        scene(
          cSchemaStart,
          note('n1', 280, 350, 'Start from the consumer: the workflow needs refund_days and eligible. Write them down before prompting.', { w: 230, title: 'Consumer first' }),
        ),
        { schema: 'accent' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [4, 5, 6, 7] },
    },
    {
      id: 'so2-2',
      beat: 'technique',
      label: 'type: object',
      description:
        'Every contract starts with a type at the top: the reply must be one JSON object, not a sentence and not a list.',
      metrics: { context: '1 rule', cost: 0 },
      scene: withStates(scene(cSchemaType), { schema: 'accent' }),
      codeRef: { file: 'contract.py', highlightLines: [5] },
    },
    {
      id: 'so2-3',
      beat: 'technique',
      label: 'properties name the fields',
      description:
        'properties lists the fields the consumer reads, each with its own type. This is the vocabulary the model must speak.',
      metrics: { context: '3 rules', cost: 0 },
      scene: withStates(scene(cSchemaProps), { schema: 'accent' }),
      codeRef: { file: 'contract.py', highlightLines: [6, 7, 8, 11] },
    },
    {
      id: 'so2-4',
      beat: 'technique',
      label: 'required: absence fails',
      description:
        'required turns missing data into invalid data: a reply without eligible is now rejected, not merely thin.',
      metrics: { context: '4 rules', cost: 0 },
      scene: withStates(scene(cSchemaReq), { schema: 'active' }),
      codeRef: { file: 'contract.py', highlightLines: [14] },
    },
    {
      id: 'so2-5',
      beat: 'technique',
      label: 'enum: a closed set',
      description:
        'currency cannot be a free string: the enum pins it to USD or EUR, so downstream switch statements never meet a surprise.',
      metrics: { context: '5 rules', cost: 0 },
      scene: withStates(scene(cSchemaEnum), { schema: 'active' }),
      codeRef: { file: 'contract.py', highlightLines: [12] },
    },
    {
      id: 'so2-6',
      beat: 'technique',
      label: 'description steers units',
      description:
        'The description field talks to the model: whole days after purchase, 30, never a month. Descriptions are prompts living inside the contract.',
      metrics: { context: '6 rules', cost: 0 },
      scene: withStates(
        scene(
          cSchemaDesc,
          note('n2', 30, 345, 'A description is a prompt in disguise: it teaches the model your units before it writes.', { w: 225, state: 'accent', title: 'Descriptions' }),
        ),
        { schema: 'accent' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [9] },
    },
    {
      id: 'so2-7',
      beat: 'technique',
      label: 'The contract rides along',
      description:
        'The schema is serialized into the prompt: the same bytes that document the contract for your team now constrain what the model writes.',
      metrics: { context: '340 ch', cost: 0 },
      scene: withStates(
        scene(
          cSchemaDesc, cZone, cModel, cEs,
          token('t-sch', 'schema', { on: 'e-sr', t: 0.5 }, { state: 'accent' }),
        ),
        { 'z-ctx': 'accent', model: 'accent', 'e-sr': 'active' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [17, 18, 19, 20, 21] },
    },
    {
      id: 'so2-8',
      beat: 'technique',
      label: 'The model fills the form',
      description:
        'Given a form instead of a question, the model fills it: same keys, same types, every run. The wording drift from lesson 1 has nowhere to go.',
      metrics: { context: '340 ch', cost: 0 },
      scene: withStates(
        scene(
          cSchemaDesc, cZone, cModel, cReplyJson, cEs, cEm,
          token('t-rep', 'JSON', { on: 'e-mr', t: 0.5 }, { state: 'accent' }),
        ),
        { reply: 'accent', model: 'active' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [24, 25] },
    },
    {
      id: 'so2-9',
      beat: 'technique',
      label: 'The validator accepts',
      description:
        'The validator replays the schema against the reply and passes it: the workflow receives typed data, and no scraping happened anywhere.',
      metrics: { context: '340 ch', cost: 0 },
      scene: withStates(
        scene(
          cSchemaDesc, cZone, cModel, cReplyJson, cValid, cStore, cEs, cEm, cEr, cEv,
          token('t-ok', 'valid', { on: 'e-vs', t: 0.5 }, { state: 'success' }),
        ),
        { valid: 'success', store: 'accent', 'e-rv': 'active' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [24, 25, 26] },
    },
    {
      id: 'so2-10',
      beat: 'case',
      label: 'Wrong type, rejected',
      description:
        'A later run quotes the days as a string. Parsing succeeds; validation does not, because it expected a number and got a string, and the reply bounces back toward the model.',
      metrics: { context: '340 ch', cost: 1 },
      scene: withStates(
        scene(
          cSchemaDesc, cZone, cModel, cReplyStr, cValid, cStore, cEs, cEm, cEr, cEv, cEj,
          token('t-rej', 'reject', { on: 'e-rej', t: 0.5 }, { state: 'error' }),
        ),
        { valid: 'error', reply: 'error', 'e-rej': 'error', model: 'accent' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [8, 9] },
    },
    {
      id: 'so2-11',
      beat: 'case',
      label: 'Missing field, rejected',
      description:
        'Another run drops eligible entirely. required is what catches absence: the validator rejects with the exact path, not a shrug.',
      metrics: { context: '340 ch', cost: 2 },
      scene: withStates(
        scene(
          badge(cValid, 'valid', 'rejected 2'), cSchemaDesc, cZone, cModel, cReplyMiss, cStore, cEs, cEm, cEr, cEv, cEj,
          token('t-rej', 'reject', { on: 'e-rej', t: 0.5 }, { state: 'error' }),
        ),
        { valid: 'error', reply: 'error', 'e-rej': 'error' },
      ),
      codeRef: { file: 'contract.py', highlightLines: [14] },
    },
    {
      id: 'so2-12',
      beat: 'insight',
      label: 'One text, two jobs',
      description:
        'Nothing was duplicated: the contract the model reads is the contract the validator enforces. One artifact, two audiences, zero drift.',
      metrics: { context: '340 ch', cost: 2 },
      scene: withStates(
        scene(
          cSchemaDesc, cZone, cModel, cReplyJson, cValid, cStore, cEs, cEm, cEr, cEv,
          note('n3', 280, 350, 'One artifact, two audiences: the model reads the schema, the validator enforces it. The same bytes do both jobs.', { w: 225, state: 'accent', title: 'Two jobs' }),
        ),
        { schema: 'accent', valid: 'dim', 'z-ctx': 'accent' },
      ),
    },
    {
      id: 'so2-13',
      beat: 'recap',
      label: 'Write the contract down',
      description:
        'Fields before prompts, required and enum to make absence and surprises invalid, descriptions to steer the writing. Then let the validator enforce every word of it.',
      metrics: { context: '340 ch', cost: 0 },
      scene: withStates(
        scene(
          cSchemaDesc, cZone, cModel, cReplyJson, cValid, cStore, cEs, cEm, cEr, cEv,
          note('r1', 30, 345, '1 · Fields before prompts.', { w: 200, title: 'Takeaway' }),
          note('r2', 280, 345, '2 · required and enum make surprises invalid.', { w: 215, title: 'Takeaway' }),
          note('r3', 520, 345, '3 · Descriptions steer the writing.', { w: 215, title: 'Takeaway' }),
        ),
        { schema: 'success', valid: 'success', store: 'success' },
      ),
    },
  ],
};

/* ── l-so-3: Parse, validate, repair ────────────────────────────────────── */

const pModel = node('cloud', 'model', 28, 185, 'model', { sublabel: 'chat API' });
const pZone = zone('z-ctx', 15, 140, 145, 170, 'CONTEXT');
const pRawF = node('doc', 'raw', 185, 40, 'raw reply', { w: 190, h: 76, sublabel: '"```json ... ```"' });
const pRawC = node('doc', 'raw', 185, 40, 'raw reply', { w: 190, h: 76, sublabel: '{ ..., true,}' });
const pRawS = node('doc', 'raw', 185, 40, 'raw reply', { w: 190, h: 76, sublabel: '{"refund_days": "30"}' });
const pRawX = node('doc', 'raw', 185, 40, 'raw reply', { w: 190, h: 76, sublabel: '{"refund_days": 30, ...}' });
const pParse = node('pill', 'parse', 190, 180, 'parse', { w: 105, sublabel: 'json.loads' });
const pValid = node('diamond', 'valid', 380, 170, 'valid?', { w: 120, h: 90 });
const pFix = node('pill', 'fix', 385, 330, 'repair', { w: 125, sublabel: 'retry with errors' });
const pStore = node('db', 'store', 580, 175, 'feature', { sublabel: 'typed data' });
const pEm = edge('e-mr', 'model', 'raw', { label: 'tokens' });
const pEp = edge('e-rp', 'raw', 'parse', { label: 'text' });
const pEv = edge('e-pv', 'parse', 'valid', { label: 'object?' });
const pEs = edge('e-vs', 'valid', 'store', { label: 'accept' });
const pEf = edge('e-vf', 'valid', 'fix', { label: 'reject' });
const pEfx = edge('e-fm', 'fix', 'model', { label: 'retry prompt', dashed: true, curve: 0.4 });

const pipelineLesson: Lesson = {
  id: 'l-so-3',
  title: 'Parse, validate, repair',
  minutes: 7,
  summary:
    'Split the gate in two: parse tolerates the text (fences, commas), validate enforces the data, and a failed validation becomes the next prompt via its own error message.',
  code: [{ file: 'repair.py', lang: 'python', source: REPAIR }],
  sources: [
    { title: 'OpenAI: Structured Outputs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
    { title: 'Anthropic docs: Structured outputs', url: 'https://docs.claude.com/en/docs/build-with-claude/structured-outputs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Gate', cost: 'Model turns' },
  steps: [
    {
      id: 'so3-1',
      beat: 'problem',
      label: 'The reply wears fences',
      description:
        'The model helpfully wraps its JSON in a markdown fence for the humans reading the chat. json.loads meets the backticks first and raises on the spot.',
      metrics: { context: 'parse', cost: 1 },
      scene: withStates(
        scene(
          pModel, pRawF, pParse, pEm, pEp,
          token('t-txt', 'text', { on: 'e-rp', t: 0.6 }, { state: 'accent' }),
        ),
        { raw: 'accent', parse: 'accent', model: 'active' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [10, 13] },
    },
    {
      id: 'so3-2',
      beat: 'technique',
      label: 'Strip the fences, then parse',
      description:
        'Unwrap the fence before parsing: slice the backticks off, then json.loads. Fences are presentation, not data.',
      metrics: { context: 'parse', cost: 1 },
      scene: withStates(
        scene(
          badge(pParse, 'parse', 'ok 1'), pModel, pRawF, pValid, pStore, pEm, pEp, pEv, pEs,
        ),
        { parse: 'success', raw: 'dim', 'e-pv': 'active', valid: 'accent' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [12, 13, 15] },
    },
    {
      id: 'so3-3',
      beat: 'technique',
      label: 'Trailing commas strike',
      description:
        'A second reply ends with a trailing comma. Strict JSON says no; the model says yes. Another parse failure, another crash in the pipe.',
      metrics: { context: 'parse', cost: 1 },
      scene: withStates(
        scene(
          pModel, pRawC, pParse, pValid, pStore, pEm, pEp, pEv, pEs,
          note('n1', 430, 40, 'A trailing comma: strict JSON says no, the model says yes. Another crash in the pipe.', { w: 215, state: 'error', title: 'Comma' }),
        ),
        { parse: 'error', raw: 'error' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [10, 14] },
    },
    {
      id: 'so3-4',
      beat: 'technique',
      label: 'Tolerate at the parse gate',
      description:
        'A local normalizer strips trailing commas before loads. The parse gate absorbs formatting noise so the next gate can judge substance.',
      metrics: { context: 'parse', cost: 1 },
      scene: withStates(
        scene(
          badge(pParse, 'parse', 'tolerant'), pModel, pRawC, pValid, pStore, pEm, pEp, pEv, pEs,
          note('n2', 430, 40, 'Tolerate format noise locally: fences, commas. But never let tolerance replace validation.', { w: 215, state: 'accent', title: 'Normalizer' }),
        ),
        { parse: 'success', raw: 'dim', 'e-pv': 'active' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [14, 15] },
    },
    {
      id: 'so3-5',
      beat: 'technique',
      label: 'Validation is the second gate',
      description:
        'Now a reply that parses cleanly but carries the wrong types. The parse gate passed it; the validator reads the schema and rejects it.',
      metrics: { context: 'validate', cost: 1 },
      scene: withStates(
        scene(
          pModel, pRawS, pParse, pValid, pStore, pEm, pEp, pEv, pEs,
          note('n3', 430, 40, 'It parsed, so the text was fine. The data inside is not: refund_days is a string.', { w: 215, state: 'error', title: 'Types' }),
        ),
        { parse: 'success', valid: 'error', 'e-vs': 'error', store: 'dim' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [17, 21, 24] },
    },
    {
      id: 'so3-6',
      beat: 'technique',
      label: 'The validator speaks precisely',
      description:
        'The rejection is a precise sentence: field, expected type, actual type. This message is not for logs. It is the payload for the next prompt.',
      metrics: { context: 'validate', cost: 1 },
      scene: withStates(
        scene(
          pModel, pRawS, pParse, pValid, pStore, pEm, pEp, pEv, pEs,
          note('n4', 560, 250, 'refund_days: expected number, got str', { w: 190, state: 'accent', title: 'The message' }),
        ),
        { valid: 'error' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [22, 23] },
    },
    {
      id: 'so3-7',
      beat: 'technique',
      label: 'Feed the error back',
      description:
        'The retry prompt carries three things: the original task, the schema, and the validator errors verbatim. The model reads its own bug report.',
      metrics: { context: 'retry prompt', cost: 2 },
      scene: withStates(
        scene(
          pModel, pRawS, pParse, pValid, pFix, pStore, pZone, pEm, pEp, pEv, pEs, pEf, pEfx,
          token('t-err', 'errors', { on: 'e-fm', t: 0.5 }, { state: 'error' }),
        ),
        { fix: 'accent', 'e-vf': 'active', model: 'accent', 'z-ctx': 'accent' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [33] },
    },
    {
      id: 'so3-8',
      beat: 'technique',
      label: 'The retry lands',
      description:
        'Second attempt, same schema, corrected types. Both gates pass and typed data reaches the feature.',
      metrics: { context: 'retry prompt', cost: 2 },
      scene: withStates(
        scene(
          badge(pParse, 'parse', 'ok 2'), pModel, pRawX, pValid, pFix, pStore, pEm, pEp, pEv, pEs, pEf, pEfx,
          token('t-ok', 'valid', { on: 'e-vs', t: 0.5 }, { state: 'success' }),
        ),
        { parse: 'success', valid: 'success', store: 'success', raw: 'dim', fix: 'dim' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [28, 31, 32] },
    },
    {
      id: 'so3-9',
      beat: 'insight',
      label: 'Two gates, two failure classes',
      description:
        'Fences and commas live in the text; wrong types live in the data. Fixing one never fixes the other, which is exactly why they are separate gates.',
      metrics: { context: 'two gates', cost: 2 },
      scene: withStates(
        scene(
          pModel, pRawX, pParse, pValid, pFix, pStore, pEm, pEp, pEv, pEs, pEf, pEfx,
          note('n5', 30, 350, 'Parse errors are formatting; validation errors are meaning. Different gates, different fixes.', { w: 225, state: 'accent', title: 'Two gates' }),
        ),
        { parse: 'accent', valid: 'accent', store: 'dim', model: 'dim' },
      ),
    },
    {
      id: 'so3-10',
      beat: 'case',
      label: 'The loop is not free',
      description:
        'The repair loop re-sends the entire prompt each time. Two attempts can triple the cost of one answer, so the retry budget is a product decision.',
      metrics: { context: 'retry prompt', cost: 3 },
      scene: withStates(
        scene(
          badge(pModel, 'model', 'turn 2'), pRawX, pParse, pValid, pFix, pStore, pEm, pEp, pEv, pEs, pEf, pEfx,
          note('n6', 430, 40, 'Every retry re-sends the whole prompt. Two attempts can triple the cost of one answer.', { w: 215, state: 'error', title: 'Cost' }),
        ),
        { fix: 'active', 'e-fm': 'active', model: 'accent' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [27, 33] },
    },
    {
      id: 'so3-11',
      beat: 'case',
      label: 'Some replies never converge',
      description:
        'A stubborn model repeats the same mistake no matter how precise the error text. Cap the retries and hand the failure to a fallback path.',
      metrics: { context: 'capped', cost: 4 },
      scene: withStates(
        scene(
          badge(pValid, 'valid', 'rejected 3'), pModel, pRawS, pParse, pFix, pStore, pEm, pEp, pEv, pEs, pEf, pEfx,
          note('n7', 560, 250, 'Cap the loop, then route the mess to the fallback path. That is the next lesson.', { w: 190, state: 'error', title: 'Cap it' }),
        ),
        { valid: 'error', fix: 'error' },
      ),
      codeRef: { file: 'repair.py', highlightLines: [27, 31, 32] },
    },
    {
      id: 'so3-12',
      beat: 'recap',
      label: 'Parse, validate, repair',
      description:
        'Unwrap and tolerate at the parse gate, enforce the schema at the validation gate, and when validation fails, make the error message the next prompt.',
      metrics: { context: 'two gates', cost: 2 },
      scene: withStates(
        scene(
          pModel, pRawX, pParse, pValid, pFix, pStore, pEm, pEp, pEv, pEs, pEf, pEfx,
          note('r1', 30, 300, '1 · Unwrap, then parse.', { w: 200, title: 'Takeaway' }),
          note('r2', 30, 360, '2 · Validate the data, not the text.', { w: 220, title: 'Takeaway' }),
          note('r3', 560, 330, '3 · Repair with the error text.', { w: 185, title: 'Takeaway' }),
        ),
        { store: 'success', parse: 'success', valid: 'success' },
      ),
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-so-basics',
  title: 'From Prose to Data',
  blurb: 'Why free text breaks pipelines and what a schema really buys you.',
  lessons: [proseLesson, contractLesson, pipelineLesson],
};
