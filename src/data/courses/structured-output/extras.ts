/**
 * Practice data module for structured-output: use cases, quiz, incident
 * drills, glossary, projects, current notes — plus two slider labs
 * (schema strictness economics, partial-JSON progress) and three
 * in-browser katas on extracting, validating and scoring JSON replies.
 */
import type { Exercise, Mission } from '../../exercises';
import type { Lab } from '../../labs';

/* ── uses ──────────────────────────────────────────────────────────────── */

export const uses: string[] = [
  'Support desk: turn a customer email into {intent, order_id, urgency} fields the ticket router can sort on',
  'Invoice pipeline: extract {vendor, total, currency} from scanned-bill summaries into the accounting schema',
  'E-commerce search: map a natural-language query to {category, price_max, sort} filters for the catalog API',
  'CRM sync: pull {company, contacts, deal_stage} out of sales-call notes without hand-copying',
  'Content tagging: label every article with {topics, sentiment} that feeds the recommendation service',
  'QA harness: grade model answers as {score, reason} so eval runs aggregate into charts, not essays',
  'Data entry automation: convert free-form maintenance reports into {asset, fault_code, severity} rows',
  'Recruiting stack: parse resumes into {skills, years_experience} the ranking model can consume',
  'Incident triage: structure alert narratives into {service, blast_radius, suspected_cause} for paging rules',
  'Voice assistants: map spoken requests to {action, params} the device can execute deterministically',
  'Healthcare intake: coerce patient descriptions into {symptom, duration, severity} codes for triage forms',
  'Finance ops: extract {counterparty, amount, due_date} from contract text into payment-schedule records',
];

/* ── quiz ──────────────────────────────────────────────────────────────── */

export const quiz: string[] = [
  'Why does regex parsing of model answers break in production?|The model rephrases the same answer in new wording each run|Regex is too slow|The model refuses regex',
  'What is a JSON Schema in this course?|A contract describing the exact shape the reply must have|A compression format|A database index',
  'What does "required" add to a schema?|Missing listed fields make the reply invalid|Fields become encrypted|Fields are optional but logged',
  'What does an enum constrain?|A value to a closed set like USD or EUR|The reply length|The model temperature',
  'Why write descriptions on schema fields?|They steer the model toward the intended units and format|They speed up tokenization|They are only for humans',
  'How do parse errors differ from validation errors?|Parse fails on the text shape; validation fails on the data shape|Parse is for images|Validation only checks dates',
  'What feeds a repair retry?|The validator error messages, plus the schema, back into the prompt|A higher temperature|A bigger context window',
  'Why cap retries?|Each retry is another billed model turn with the full prompt|Retries corrupt the database|JSON cannot be retried',
  'What does a partial-JSON parser do?|Closes open braces and quotes so a prefix can parse|Rents more GPUs|Drops the last field',
  'When can a streamed field be rendered?|Once its value is complete, not mid-string or mid-number|The instant its key appears|Only after 100 tokens',
  'Why can naive brace counting misfire?|A brace inside a string literal is data, not structure|Braces are deprecated|Streaming reverses braces',
  'What happens after the retry budget is spent?|The raw output is routed to a human-review fallback|The request is deleted|The server restarts',
  'Structured output vs tool calls: who acts?|Structured output returns data; your code acts|Both trigger side effects|Tool calls are read-only',
  'What is a tool input_schema?|The same JSON Schema discipline, applied to arguments|A license file|A rate limit',
  'Why still validate when codegen gave you a type?|Generated types check compile time, not runtime bytes|Types run at runtime|Validation is automatic in TS',
  'What does "parse, do not validate" mean here?|Validated data becomes a trusted domain type downstream|Parse JSON twice|Never use schemas',
];

/* ── challenges ────────────────────────────────────────────────────────── */

export const challenges: [string, string][] = [
  ['After a prompt tweak, the extract regex returns null for a third of replies', 'Replace the substring scraping with a schema plus validator; until then, alert on the parse-null rate.'],
  ['json.loads crashes on fenced output with trailing commas', 'Strip code fences and tolerate trailing commas at the parse layer, then validate strictly downstream.'],
  ['Replies parse but refund_days arrives as the string "30"', 'Validate types at the boundary and feed the error message back in a single structured retry.'],
  ['The streamed UI shows "1" then "12" for the same field', 'Render a value only after its closing quote or delimiter arrives; parse prefixes, not fragments.'],
  ['The fallback queue grew from 2% to 15% overnight', 'Alert on fallback rate, inspect the queued raw outputs, and fix the schema description that drifted.'],
  ['The TypeScript interface and the prompt schema disagree on a field name', 'Generate the type from the schema in CI so a rename fails the build, not production.'],
];

/* ── glossary ──────────────────────────────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Structured output', 'Constraining a model reply to a schema so code can consume it directly'],
  ['JSON Schema', 'A declarative contract: types, properties, required fields, enums, descriptions'],
  ['Contract', 'The agreed shape between the model and your pipeline, enforced by a validator'],
  ['Parse', 'Turning reply text into an object; fails on fences, commas, truncation'],
  ['Validate', 'Checking the parsed object against the schema; returns precise per-field errors'],
  ['Repair loop', 'Re-prompting with the validator errors so the model fixes its own output'],
  ['Partial JSON', 'A prefix of a streamed reply made parseable by closing open syntax'],
  ['Streaming', 'Tokens arriving incrementally; fields render as their values complete'],
  ['Retry budget', 'The maximum number of repair turns you will pay for one request'],
  ['Fallback', 'The path when retries fail: queue for human review, never crash'],
  ['Tool call', 'The model requests a named function with schema-checked arguments; your runtime executes it'],
  ['Codegen', 'Deriving the static type from the schema so they cannot drift'],
];

/* ── project / builder / stretch ───────────────────────────────────────── */

export const project: string[] = [
  'Ship an order-lookup feature that turns a customer question into typed, stored data',
  'Write the JSON Schema for OrderFacts: order_id (string), status (enum), eta_days (number), with descriptions',
  'Build the parse layer: strip fences, tolerate trailing commas, then json.loads with clear errors',
  'Add the validator: check types, required and enum; return per-field messages with paths',
  'Add one structured retry feeding the errors back, then a review-queue fallback, and track parse, retry and fallback rates. Done when a mocked reply with a wrong-typed field round-trips into a typed record in storage with the failure rates on a dashboard',
];

export const builder: string[] = [
  'Generate the TypeScript types from the schema in CI and fail the build on drift',
  'Add streaming with a partial-JSON parser and render fields as they complete',
  'Track per-field validation error rates and fix the worst description every week',
  'Cache last-known-good output per question as a degraded-mode fallback',
  'Add redaction so only schema-approved fields ever reach storage',
];

export const stretch: string[] = [
  'Support two schema versions side by side during migrations with a conversion step',
  'Bound p95 latency across stream, validate and retry stages separately, with alerts',
  'Auto-repair numeric and casing drift with a deterministic normalizer before the model retry',
  'Build a replay harness: every production failure replays against the new schema in CI',
  'Serve mixed mode: tool calls to gather facts, then one structured output to answer',
];

/* ── current ───────────────────────────────────────────────────────────── */

export const current: [string, string, string, string][] = [
  [
    'Constrained decoding makes schemas load-bearing',
    'OpenAI\'s structured outputs guide documents strict schema conformance via constrained decoding and lists which JSON Schema features are unsupported — the schema is now part of the API contract, not a suggestion.',
    'OpenAI: Structured Outputs',
    'https://platform.openai.com/docs/guides/structured-outputs',
  ],
  [
    'JSON Schema is a vocabulary, not a validator',
    'The JSON Schema getting-started guide stresses that a schema asserts constraints ("type", "required", "enum") while a separate validator enforces them — exactly the split between the contract in your prompt and the gate in your pipeline.',
    'JSON Schema: Getting started',
    'https://json-schema.org/learn/getting-started-step-by-step',
  ],
  [
    'Claude answers in schema-shaped JSON on request',
    'Anthropic\'s structured outputs page collects the patterns for getting schema-shaped JSON from Claude: prompting, prefills and tool-based extraction. Validation and repair still belong to your pipeline.',
    'Anthropic docs: Structured outputs',
    'https://docs.claude.com/en/docs/build-with-claude/structured-outputs',
  ],
];

/* ── labs ──────────────────────────────────────────────────────────────── */

export const labs: Lab[] = [
  {
    title: 'Schema strictness vs retries',
    inputs: [
      ['Schema strictness', 10, 100, 80, 5],
      ['Requests per day', 500, 20000, 5000, 500],
      ['Downstream fields', 1, 12, 5, 1],
    ],
    run: ([strict = 80, req = 5000, fields = 5]) => {
      // Prompt-only schemas: every extra constraint is another chance for
      // the model to miss (retries), while looseness leaks mess downstream.
      const retries = Math.round(req * (strict / 100) * 0.0035);
      const downstream = Math.round(req * Math.pow((100 - strict) / 100, 2) * 0.02 * fields);
      const escaped = Math.round(downstream * 0.3);
      let verdict = 'Balanced band: retries are occasional and downstream errors stay rare. Most teams settle here.';
      if (strict >= 95) verdict = 'Maximum strictness: every extra constraint is another way for the model to miss. Retries dominate. Loosen one field and watch both bars.';
      else if (strict <= 20) verdict = 'Almost schema-less: retries vanish, but malformed records flood downstream. This is lesson 1 in numbers.';
      else if (downstream > retries * 2) verdict = 'The tipping point: you saved on retries, but downstream now catches more junk than the loop ever would have.';
      return {
        rows: [
          ['Replies needing a retry', retries, '/day'],
          ['Retry turns billed', retries, 'turns'],
          ['Downstream type errors', downstream, '/day'],
          ['Escaped to users', escaped, '/day'],
        ],
        note: verdict,
      };
    },
  },
  {
    title: 'Partial JSON progress',
    inputs: [
      ['Reply size (tokens)', 50, 800, 300, 25],
      ['Stream rate (tokens/s)', 20, 200, 80, 10],
      ['Fields in object', 2, 12, 5, 1],
    ],
    run: ([total = 300, rate = 80, fields = 5]) => {
      // Fields complete evenly through the stream, so time-to-first-field
      // is total/fields/rate: schema shape, not bandwidth, drives paint.
      const full = +(total / rate).toFixed(1);
      const first = +(total / fields / rate).toFixed(2);
      const progress = Math.min(100, Math.round((rate / total) * 100));
      const rendered = Math.min(fields, Math.floor((fields * rate) / total));
      const note = fields <= 2
        ? 'Two fat fields: the UI stays empty for over half the wait. Schema shape, not bandwidth, drives perceived latency.'
        : first < 0.5
          ? 'First field on screen in under half a second: more, smaller fields turn the wait into a progress bar.'
          : 'Fields complete evenly, but big objects still hide early progress. Split the schema for an earlier first paint.';
      return {
        rows: [
          ['Time to full reply', full, 's'],
          ['Time to first field', first, 's'],
          ['Progress at 1 s', progress, '%'],
          ['Fields rendered at 1 s', rendered],
        ],
        note,
      };
    },
  },
];

/* ── missions (keyed by lab title) ─────────────────────────────────────── */

export const missions: Record<string, Mission[]> = {
  'Schema strictness vs retries': [
    ['Cut retries below 10 a day while downstream errors stay at 30 or fewer', (_v, r) => r[0]! < 10 && r[2]! <= 30],
    ['Make downstream errors 10x the retry count', (_v, r) => r[2]! >= 10 * r[0]!],
  ],
  'Partial JSON progress': [
    ['Get the first field on screen in under 0.5 s', (_v, r) => r[1]! < 0.5],
    ['Show at least one completed field within the first second', (_v, r) => r[3]! >= 1],
  ],
};

/* ── exercises (in-browser katas, difficulty ascending) ────────────────── */

export const exercises: Exercise[] = [
  {
    task: 'Extract the first JSON object from a messy reply: return the substring from the first { to the last } (empty string if there is no object).',
    starter: 'function extractFirstJson(text) {\n  // your code here\n}',
    solution:
      'function extractFirstJson(text) {\n' +
      '  const start = text.indexOf("{");\n' +
      '  const end = text.lastIndexOf("}");\n' +
      '  return start >= 0 && end > start ? text.slice(start, end + 1) : "";\n' +
      '}',
    tests: [
      [`extractFirstJson('\`\`\`json\\n{"a":1}\\n\`\`\`')`, '{"a":1}'],
      [`extractFirstJson('Sure! {"a":1} hope this helps')`, '{"a":1}'],
      [`extractFirstJson('{"a":1,"b":{"c":2}}')`, '{"a":1,"b":{"c":2}}'],
      [`extractFirstJson('no object here')`, ''],
    ],
  },
  {
    task: 'Validate a doc against {name: string, qty: number}: return [] when valid, else one message per problem, checking name first ("missing field: name", "name: expected string"), then qty.',
    starter: 'function validate(doc) {\n  // your code here\n}',
    solution:
      'function validate(doc) {\n' +
      '  const errs = [];\n' +
      '  if (!("name" in doc)) errs.push("missing field: name");\n' +
      '  else if (typeof doc.name !== "string") errs.push("name: expected string");\n' +
      '  if (!("qty" in doc)) errs.push("missing field: qty");\n' +
      '  else if (typeof doc.qty !== "number") errs.push("qty: expected number");\n' +
      '  return errs;\n' +
      '}',
    tests: [
      [`validate({ name: "bolt", qty: 3 })`, []],
      [`validate({ name: "bolt" })`, ['missing field: qty']],
      [`validate({ name: 3, qty: "3" })`, ['name: expected string', 'qty: expected number']],
    ],
  },
  {
    task: 'Given schema { properties: {...}, required: [...] } and a doc, return the percent (0-100) of schema properties present in the doc; halve the score if any required field is missing.',
    starter: 'function coverage(schema, doc) {\n  // your code here\n}',
    solution:
      'function coverage(schema, doc) {\n' +
      '  const keys = Object.keys(schema.properties);\n' +
      '  const present = keys.filter((k) => k in doc).length;\n' +
      '  const missingReq = schema.required.filter((k) => !(k in doc)).length;\n' +
      '  const pct = (100 * present) / keys.length;\n' +
      '  return missingReq > 0 ? pct / 2 : pct;\n' +
      '}',
    tests: [
      [`coverage({ properties: { a: 1, b: 2 }, required: [] }, { a: 1, b: 2 })`, 100],
      [`coverage({ properties: { a: 1, b: 2, c: 3, d: 4 }, required: [] }, { a: 1 })`, 25],
      [`coverage({ properties: { a: 1, b: 2 }, required: ["b"] }, { a: 1 })`, 25],
      [`coverage({ properties: { a: 1 }, required: ["a"] }, {})`, 0],
    ],
  },
];
