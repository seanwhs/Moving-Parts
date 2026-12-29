/**
 * Chapter 4 — Agents at Work. Orchestration patterns that scale one loop
 * into a system: parallel calls, handoffs, plans.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const PARALLEL_TS = `// parallel.ts — one response, many tool_use blocks
const res = await client.messages.create({
  model: "claude-sonnet-4-5",
  tools: [getWeather, getTime, getFlight],
  messages,
});

// res.content can hold SEVERAL tool_use blocks
const toolUses = res.content.filter((b) => b.type === "tool_use");

// fan out: run them concurrently
const results = await Promise.all(
  toolUses.map((b) => runToolSafe(b.name, b.input)),
);

// fan in: every result must carry its tool_use_id
messages.push({
  role: "user",
  content: toolUses.map((b, i) => ({
    type: "tool_result",
    tool_use_id: b.id,
    content: results[i],
  })),
});
`;

const HANDOFF_TS = `// handoff.ts — the orchestrator calls a specialist
const triageAgent = {
  name: "hand_to_refunds",
  description: "Transfer the task to the refunds specialist",
  input_schema: {
    type: "object",
    properties: { case_summary: { type: "string" } },
    required: ["case_summary"],
  },
};

// the orchestrator's loop, on tool_use === "hand_to_refunds":
const specialistMessages = [
  { role: "user", content: block.input.case_summary },  // the handoff
];
return runAgent(specialistMessages);   // a fresh loop, fresh window
`;

const PLAN_TS = `// plan.ts — write the plan into context, keep it there
const todo = {
  name: "update_todo",
  description: "Rewrite the task checklist that stays in context",
  input_schema: {
    type: "object",
    properties: {
      items: { type: "array", items: { type: "string" } },
    },
    required: ["items"],
  },
};

// each update replaces the checklist block in context:
// [x] fetch flight options
// [ ] compare prices            ← the model sees this every turn
// [ ] book the cheapest
`;

/* ── l-parallel ────────────────────────────────────────────────────────── */

const pu = node('user', 'user', 30, 185, 'You');
const pag = node('rect', 'agent', 140, 195, 'agent.ts');
const pmo = node('cloud', 'model', 370, 55, 'Claude');
const pt1 = node('rect', 'tool1', 600, 45, 'get_weather', { sublabel: 'independent', w: 140, h: 46 });
const pt2 = node('rect', 'tool2', 600, 130, 'get_time', { sublabel: 'independent', w: 140, h: 46 });
const pt3 = node('rect', 'tool3', 600, 215, 'get_flight', { sublabel: 'independent', w: 140, h: 46 });
const peUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const peAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const peMA = edge('e-ma', 'model', 'agent', { label: '3× tool_use', curve: -0.16 });
const pe1 = edge('e-1', 'agent', 'tool1', { label: 'A', curve: -0.15 });
const pe2 = edge('e-2', 'agent', 'tool2', { label: 'B' });
const pe3 = edge('e-3', 'agent', 'tool3', { label: 'C', curve: 0.15 });
const pb1 = edge('b-1', 'tool1', 'agent', { label: 'res A', curve: -0.35, dashed: true });
const pb2 = edge('b-2', 'tool2', 'agent', { label: 'res B', curve: 0.3, dashed: true });
const pb3 = edge('b-3', 'tool3', 'agent', { label: 'res C', curve: 0.35, dashed: true });

const parallelLesson: Lesson = {
  id: 'l-parallel',
  title: 'Parallel tools',
  minutes: 6,
  summary:
    'One response can carry several tool_use blocks. Independent calls fan out concurrently; results fan back in, each addressed to its tool_use id. Latency drops from three round-trips to one.',
  code: [{ file: 'parallel.ts', lang: 'ts', source: PARALLEL_TS }],
  sources: [
    { title: 'Claude Platform Docs — How tool use works (multiple tools per response)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'lp-1',
      beat: 'problem',
      label: 'Three needs, one trip to the model',
      description:
        '“What’s the weather, the local time, and the cheapest flight?” Running the loop serially pays three full round-trips for three unrelated facts.',
      metrics: { turn: 1, toolCalls: 0, context: '82 tok', cost: '$0.0006' },
      scene: withStates(scene(pu, pag, pmo, pt1, pt2, pt3, peUA, peAM, peMA), {
        'e-am': 'active',
        pag: 'active',
      }),
      codeRef: { file: 'parallel.ts', highlightLines: [1, 2, 3, 4, 5] },
    },
    {
      id: 'lp-2',
      beat: 'technique',
      label: 'The model batches its requests',
      description:
        'It returns one response with three tool_use blocks. Nothing new to install — your loop already reads res.content as a list.',
      metrics: { turn: 2, toolCalls: 3, context: '216 tok', cost: '$0.0013' },
      scene: withStates(
        scene(
          pu,
          pag,
          pmo,
          pt1,
          pt2,
          pt3,
          peUA,
          peAM,
          peMA,
          pe1,
          pe2,
          pe3,
          token('t-a', 'tool_use', { on: 'e-1', t: 0.5 }),
          token('t-b', 'tool_use', { on: 'e-2', t: 0.5 }),
          token('t-c', 'tool_use', { on: 'e-3', t: 0.5 }),
        ),
        { 'e-ma': 'active', 'e-1': 'active', 'e-2': 'active', 'e-3': 'active', pag: 'active' },
      ),
      codeRef: { file: 'parallel.ts', highlightLines: [7, 8, 9, 10, 11] },
    },
    {
      id: 'lp-3',
      beat: 'technique',
      label: 'Fan out with Promise.all',
      description:
        'The three tools run concurrently in your code. They don’t know about each other, so order doesn’t matter.',
      metrics: { turn: 2, toolCalls: 3, context: '216 tok', cost: '$0.0013' },
      scene: withStates(
        scene(
          pu,
          badge(pag, 'agent', '∥3'),
          pmo,
          pt1,
          pt2,
          pt3,
          peUA,
          peAM,
          peMA,
          pe1,
          pe2,
          pe3,
          pb1,
          pb2,
          pb3,
          token('t-ra', 'res A', { on: 'b-1', t: 0.5 }, { state: 'success' }),
          token('t-rb', 'res B', { on: 'b-2', t: 0.5 }, { state: 'success' }),
          token('t-rc', 'res C', { on: 'b-3', t: 0.5 }, { state: 'success' }),
        ),
        { pt1: 'active', pt2: 'active', pt3: 'active', 'b-1': 'active', 'b-2': 'active', 'b-3': 'active' },
      ),
      codeRef: { file: 'parallel.ts', highlightLines: [13, 14, 15, 16] },
    },
    {
      id: 'lp-4',
      beat: 'technique',
      label: 'Fan in by tool_use id',
      description:
        'Each tool_result carries the tool_use_id it answers. One user message can hold all three; the model matches them up.',
      metrics: { turn: 3, toolCalls: 3, context: '438 tok', cost: '$0.0027' },
      scene: withStates(
        scene(
          pu,
          badge(pag, 'agent', '∥3'),
          pmo,
          pt1,
          pt2,
          pt3,
          peUA,
          peAM,
          peMA,
          pe1,
          pe2,
          pe3,
          pb1,
          pb2,
          pb3,
          token('t-all', '3× tool_result', { at: 'agent', state: 'success' }),
        ),
        { pt1: 'success', pt2: 'success', pt3: 'success', pag: 'success' },
      ),
      codeRef: { file: 'parallel.ts', highlightLines: [18, 19, 20, 21, 22, 23, 24, 25, 26] },
    },
    {
      id: 'lp-5',
      beat: 'insight',
      label: 'One round-trip instead of three',
      description:
        'The meter is the insight: three facts, one model call to request them, one call to use them. Parallelism is free structure — the loop already supports it.',
      metrics: { turn: 3, toolCalls: 3, context: '438 tok', cost: '$0.0027' },
      scene: withStates(
        scene(
          pu,
          badge(pag, 'agent', '∥3'),
          pmo,
          pt1,
          pt2,
          pt3,
          peUA,
          peAM,
          peMA,
          pe1,
          pe2,
          pe3,
          pb1,
          pb2,
          pb3,
          note('n1', 90, 300, 'Independent calls batch in one turn; dependent ones cannot.', {
            w: 225,
            state: 'accent',
            title: 'The rule',
          }),
        ),
        { pag: 'accent', pmo: 'dim', user: 'dim' },
      ),
      codeRef: { file: 'parallel.ts', highlightLines: [13, 18] },
    },
    {
      id: 'lp-6',
      beat: 'case',
      label: 'Dependent calls must wait',
      description:
        '“Book whichever flight is cheapest” — the booking needs the comparison first. Batched requests would guess; the loop must run two turns.',
      metrics: { turn: 4, toolCalls: 4, context: '621 tok', cost: '$0.0039' },
      scene: withStates(
        scene(
          pu,
          badge(pag, 'agent', '∥1'),
          pmo,
          pt1,
          pt2,
          pt3,
          peUA,
          peAM,
          peMA,
          pe1,
          pe2,
          pe3,
          pb1,
          pb2,
          pb3,
          token('t-dep', 'needs res C', { at: 'tool3', state: 'error' }),
          note('n2', 90, 295, 'If call B reads call A’s output, it waits for turn 3.', {
            w: 215,
            state: 'error',
            title: 'Ordering',
          }),
        ),
        { pt3: 'error', 'e-3': 'error' },
      ),
      codeRef: { file: 'parallel.ts', highlightLines: [7, 13] },
    },
  ],
};

/* ── l-handoff ─────────────────────────────────────────────────────────── */

const hu = node('user', 'user', 30, 185, 'You');
const hOrch = node('rect', 'orch', 140, 190, 'orchestrator', { sublabel: 'triage loop' });
const hSpec = node('rect', 'spec', 420, 190, 'refunds agent', { sublabel: 'specialist loop' });
const hMo1 = node('cloud', 'model1', 145, 55, 'Claude', { sublabel: 'orchestrator’s', w: 120 });
const hMo2 = node('cloud', 'model2', 420, 55, 'Claude', { sublabel: 'specialist’s', w: 120 });
const hRef = node('db', 'refdb', 620, 195, 'refunds DB', { sublabel: 'specialist tool' });
const heU = edge('e-u', 'user', 'orch', { label: 'complaint' });
const heOM = edge('e-om', 'orch', 'model1', { label: 'messages', curve: -0.2 });
const heMO = edge('e-mo', 'model1', 'orch', { label: 'handoff', curve: -0.2 });
const heHS = edge('e-hs', 'orch', 'spec', { label: 'case summary' });
const heSM = edge('e-sm', 'spec', 'model2', { label: 'messages', curve: -0.2 });
const heMS = edge('e-ms', 'model2', 'spec', { label: 'response', curve: -0.2 });
const heSR = edge('e-sr', 'spec', 'refdb', { label: 'query' });
const heRS = edge('e-rs', 'refdb', 'spec', { label: 'rows', curve: 0.3 });

const handoffLesson: Lesson = {
  id: 'l-handoff',
  title: 'Handoffs: two agents, one task',
  minutes: 7,
  summary:
    'A handoff is a tool call whose tool is another agent. The orchestrator compresses the case into a summary; the specialist starts a fresh loop with a fresh context window built around it.',
  code: [{ file: 'handoff.ts', lang: 'ts', source: HANDOFF_TS }],
  sources: [
    { title: 'Anthropic — Building effective agents (orchestrator-workers)', url: 'https://www.anthropic.com/research/building-effective-agents' },
    { title: 'Claude Platform Docs — How tool use works', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'lh-1',
      beat: 'problem',
      label: 'One loop, too many jobs',
      description:
        'The triage agent now needs refund policies, database schemas, tone guidelines — every capability crowds one context window and one system prompt.',
      metrics: { turn: 1, toolCalls: 0, context: '4.1k tok', cost: '$0.003' },
      scene: withStates(
        scene(hu, hOrch, hMo1, heU, heOM, heMO, note('n1', 330, 300, 'Every skill added makes every task slower and muddier.', {
          w: 230,
          state: 'error',
          title: 'Context sprawl',
        })),
        { hOrch: 'error' },
      ),
      codeRef: { file: 'handoff.ts', highlightLines: [1, 2] },
    },
    {
      id: 'lh-2',
      beat: 'technique',
      label: 'Split by responsibility',
      description:
        'Give the orchestrator one tool: hand_to_refunds. The specialist gets its own loop, its own tools, its own focused prompt.',
      metrics: { turn: 1, toolCalls: 0, context: '4.1k tok', cost: '$0.003' },
      scene: withStates(scene(hu, hOrch, hSpec, hMo1, hMo2, hRef, heU, heOM, heMO, heHS, heSM, heMS, heSR, heRS), {
        hOrch: 'accent',
        hSpec: 'accent',
      }),
      codeRef: { file: 'handoff.ts', highlightLines: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
    },
    {
      id: 'lh-3',
      beat: 'technique',
      label: 'The orchestrator compresses the case',
      description:
        'It calls hand_to_refunds with a case_summary — not the raw transcript. The handoff payload is the interface between the two loops.',
      metrics: { turn: 2, toolCalls: 1, context: '4.6k tok', cost: '$0.004' },
      scene: withStates(
        scene(
          hu,
          hOrch,
          hSpec,
          hMo1,
          hMo2,
          hRef,
          heU,
          heOM,
          heMO,
          heHS,
          heSM,
          heMS,
          heSR,
          heRS,
          token('t-case', 'case_summary', { on: 'e-hs', t: 0.5 }),
        ),
        { 'e-hs': 'active', hOrch: 'active', hMo1: 'active' },
      ),
      codeRef: { file: 'handoff.ts', highlightLines: [11, 12, 13, 14] },
    },
    {
      id: 'lh-4',
      beat: 'technique',
      label: 'The specialist starts fresh',
      description:
        'A new loop opens with the summary as its first message: 200 tokens of relevant context instead of 4k of everything. It queries its own database.',
      metrics: { turn: 3, toolCalls: 2, context: '1.9k tok', cost: '$0.005' },
      scene: withStates(
        scene(
          hu,
          hOrch,
          badge(hSpec, 'spec', '2'),
          hMo1,
          hMo2,
          hRef,
          heU,
          heOM,
          heMO,
          heHS,
          heSM,
          heMS,
          heSR,
          heRS,
          token('t-q', 'query', { on: 'e-sr', t: 0.5 }),
        ),
        { hSpec: 'active', hMo2: 'active', 'e-sr': 'active', hRef: 'accent' },
      ),
      codeRef: { file: 'handoff.ts', highlightLines: [15, 16, 17] },
    },
    {
      id: 'lh-5',
      beat: 'technique',
      label: 'The result flows back up',
      description:
        'The specialist returns its final answer as the tool_result of the handoff call. The orchestrator reads it like any other observation.',
      metrics: { turn: 4, toolCalls: 1, context: '5.2k tok', cost: '$0.007' },
      scene: withStates(
        scene(
          hu,
          badge(hOrch, 'orch', '4'),
          hSpec,
          hMo1,
          hMo2,
          hRef,
          heU,
          heOM,
          heMO,
          heHS,
          heSM,
          heMS,
          heSR,
          heRS,
          token('t-back', 'tool_result', { on: 'e-hs', t: 0.45 }, { state: 'success' }),
          token('t-fin', 'answer', { at: 'user' }, { state: 'success' }),
        ),
        { hSpec: 'success', hOrch: 'success', hu: 'success', 'e-hs': 'accent' },
      ),
      codeRef: { file: 'handoff.ts', highlightLines: [18] },
    },
    {
      id: 'lh-6',
      beat: 'insight',
      label: 'Context is the interface',
      description:
        'Modules in classic code share types; agents share context. The handoff summary is the type signature — vague payloads create vague specialists.',
      metrics: { turn: 4, toolCalls: 1, context: '5.2k tok', cost: '$0.007' },
      scene: withStates(
        scene(
          hu,
          hOrch,
          hSpec,
          hMo1,
          hMo2,
          hRef,
          heU,
          heOM,
          heMO,
          heHS,
          heSM,
          heMS,
          heSR,
          heRS,
          note('n1', 90, 300, 'The summary is a compression you must design. Garbage handoff, garbage refund.', {
            w: 230,
            state: 'accent',
            title: 'Design the payload',
          }),
        ),
        { hOrch: 'accent', hSpec: 'accent', user: 'dim' },
      ),
      codeRef: { file: 'handoff.ts', highlightLines: [11, 13, 15] },
    },
    {
      id: 'lh-7',
      beat: 'case',
      label: 'Ping-pong handoffs',
      description:
        'Split too far and agents start handing work back and forth, each turn re-paying the summary tax. One clean hop beats three blurry ones.',
      metrics: { turn: 9, toolCalls: 5, context: '11.3k tok', cost: '$0.018' },
      scene: withStates(
        scene(
          hu,
          badge(hOrch, 'orch', '5'),
          badge(hSpec, 'spec', '4'),
          hMo1,
          hMo2,
          hRef,
          heU,
          heOM,
          heMO,
          heHS,
          heSM,
          heMS,
          heSR,
          heRS,
          token('t-pp', '…again?', { on: 'e-hs', t: 0.5 }, { state: 'error' }),
          note('n2', 90, 295, 'Handoffs cost tokens and blur intent. Split by capability, not by habit.', {
            w: 225,
            state: 'error',
            title: 'Over-decomposition',
          }),
        ),
        { hOrch: 'error', hSpec: 'error', 'e-hs': 'error' },
      ),
      codeRef: { file: 'handoff.ts', highlightLines: [18] },
    },
  ],
};

/* ── l-plan ────────────────────────────────────────────────────────────── */

const du = node('user', 'user', 30, 185, 'You');
const dag = node('rect', 'agent', 145, 190, 'agent.ts');
const dmo = node('cloud', 'model', 385, 60, 'Claude');
const dtodo = node('list', 'todo', 610, 165, 'todo', { sublabel: 'in context', h: 110 });
const deUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const deAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const deMA = edge('e-ma', 'model', 'agent', { label: 'response', curve: -0.16 });
const deAT = edge('e-at', 'agent', 'todo', { label: 'update_todo' });
const deTM = edge('e-tm', 'todo', 'agent', { label: 'stays in context', curve: 0.35, dashed: true });

const planLesson: Lesson = {
  id: 'l-plan',
  title: 'Plan, then act',
  minutes: 6,
  summary:
    'For tasks longer than a few turns, let the model write its checklist into context and update it every turn. The plan anchors attention across the whole run — and shows you exactly where it is.',
  code: [{ file: 'plan.ts', lang: 'ts', source: PLAN_TS }],
  sources: [
    { title: 'Anthropic — Building effective agents', url: 'https://www.anthropic.com/research/building-effective-agents' },
    { title: 'Claude Platform Docs — Context windows', url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows' },
  ],
  steps: [
    {
      id: 'ldp-1',
      beat: 'problem',
      label: 'Long tasks drift',
      description:
        'Twenty turns in, the agent is polishing step 2’s output and has quietly forgotten step 6 exists. Attention diffuses across a big window.',
      metrics: { turn: 21, toolCalls: 11, context: '9.8k tok', cost: '$0.06' },
      scene: withStates(
        scene(badge(dag, 'agent', '21'), du, dmo, dtodo, deUA, deAM, deMA, deAT, deTM),
        { dag: 'error' },
      ),
      codeRef: { file: 'plan.ts', highlightLines: [1, 2] },
    },
    {
      id: 'ldp-2',
      beat: 'technique',
      label: 'Give the plan a place to live',
      description:
        'Add one more tool — update_todo — whose only job is rewriting a checklist block that lives in the context window.',
      metrics: { turn: 21, toolCalls: 11, context: '9.8k tok', cost: '$0.06' },
      scene: withStates(scene(badge(dag, 'agent', '21'), du, dmo, dtodo, deUA, deAM, deMA, deAT, deTM), {
        dtodo: 'accent',
        dag: 'accent',
      }),
      codeRef: { file: 'plan.ts', highlightLines: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    },
    {
      id: 'ldp-3',
      beat: 'technique',
      label: 'The model writes its own plan',
      description:
        'First turn: update_todo with three items. The checklist enters context as data — visible to the model on every subsequent call.',
      metrics: { turn: 22, toolCalls: 12, context: '10.1k tok', cost: '$0.07' },
      scene: withStates(
        scene(
          badge(dag, 'agent', '22'),
          du,
          dmo,
          dtodo,
          deUA,
          deAM,
          deMA,
          deAT,
          deTM,
          token('t-plan', 'write plan', { on: 'e-at', t: 0.5 }, { state: 'accent' }),
        ),
        { dtodo: 'accent', 'e-at': 'active', dag: 'active' },
      ),
      codeRef: { file: 'plan.ts', highlightLines: [17, 18, 19, 20, 21, 22] },
    },
    {
      id: 'ldp-4',
      beat: 'technique',
      label: 'Every turn re-reads the plan',
      description:
        'The checklist rides along in context, so each call re-anchors the model on what is done and what is next. Drift has to fight the plan.',
      metrics: { turn: 26, toolCalls: 13, context: '10.9k tok', cost: '$0.08' },
      scene: withStates(
        scene(
          badge(dag, 'agent', '26'),
          du,
          dmo,
          dtodo,
          deUA,
          deAM,
          deMA,
          deAT,
          deTM,
          token('t-anchor', 're-read', { on: 'e-tm', t: 0.5 }, { state: 'accent' }),
        ),
        { dtodo: 'accent', 'e-tm': 'accent' },
      ),
      codeRef: { file: 'plan.ts', highlightLines: [17, 18, 19] },
    },
    {
      id: 'ldp-5',
      beat: 'insight',
      label: 'The plan is observability for free',
      description:
        'Because the plan is data in context, you can read it too: watch it update to know exactly where a long run is — without parsing anything.',
      metrics: { turn: 26, toolCalls: 13, context: '10.9k tok', cost: '$0.08' },
      scene: withStates(
        scene(
          badge(dag, 'agent', '26'),
          du,
          dmo,
          badge(dtodo, 'todo', '2/3'),
          deUA,
          deAM,
          deMA,
          deAT,
          deTM,
          note('n1', 110, 300, 'A plan in context is a progress bar you got for free.', {
            w: 225,
            state: 'accent',
            title: 'Why it works',
          }),
        ),
        { dtodo: 'success', dag: 'accent' },
      ),
      codeRef: { file: 'plan.ts', highlightLines: [17, 18, 19, 20] },
    },
    {
      id: 'ldp-6',
      beat: 'case',
      label: 'Plans rot too',
      description:
        'The world changed (flight sold out) but the plan didn’t. A stale checklist is worse than none — models obey it. Prompt for replanning when reality disagrees.',
      metrics: { turn: 28, toolCalls: 13, context: '11.6k tok', cost: '$0.09' },
      scene: withStates(
        scene(
          badge(dag, 'agent', '28'),
          du,
          dmo,
          badge(dtodo, 'todo', '2/3'),
          deUA,
          deAM,
          deMA,
          deAT,
          deTM,
          token('t-stale', 'stale', { at: 'todo', state: 'error' }),
          note('n2', 110, 295, '“If reality contradicts the plan, rewrite the plan first.”', {
            w: 220,
            state: 'error',
            title: 'Replan rule',
          }),
        ),
        { dtodo: 'error', dag: 'error' },
      ),
      codeRef: { file: 'plan.ts', highlightLines: [7, 8, 9] },
    },
  ],
};

export const ch4: Chapter = {
  id: 'ch-patterns',
  title: 'Agents at Work',
  blurb: 'Orchestration patterns that scale one loop into a system.',
  lessons: [parallelLesson, handoffLesson, planLesson],
};
