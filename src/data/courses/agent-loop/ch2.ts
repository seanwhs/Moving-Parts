/**
 * Chapter 2 — The Loop. The while-loop behind every agent: decide, act,
 * observe, repeat. The signature diagram of the course.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

export const AGENT_TS = `// agent.ts — the entire agent, in one honest file
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

const tools = [{
  name: "get_weather",
  description: "Current weather for a city",
  input_schema: {
    type: "object",
    properties: { city: { type: "string" } },
    required: ["city"],
  },
}];

function runTool(name: string, args: Record<string, unknown>) {
  if (name === "get_weather") return getWeather(args.city as string);
  throw new Error("Unknown tool: " + name);
}

export async function runAgent(userMessage: string) {
  const messages = [{ role: "user", content: userMessage }];

  while (true) {                                  // ← the whole trick
    const res = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1024,
      tools,                                      // the contract
      messages,                                   // full history, every time
    });

    messages.push({ role: "assistant", content: res.content });

    if (res.stop_reason === "end_turn") {         // done → final answer
      return res.content;
    }

    for (const block of res.content) {           // usually one tool_use
      if (block.type !== "tool_use") continue;
      const result = await runTool(block.name, block.input);
      messages.push({
        role: "user",
        content: [{
          type: "tool_result",
          tool_use_id: block.id,
          content: result,
        }],
      });
    }
  }                                               // loop again
}
`;

/* shared geometry for the loop diagram */
const u = node('user', 'user', 30, 185, 'You');
const ag = node('rect', 'agent', 150, 192, 'agent.ts', { sublabel: 'your while-loop' });
const mo = node('cloud', 'model', 385, 60, 'Claude', { sublabel: 'the model' });
const tl = node('rect', 'tool', 595, 200, 'get_weather', { sublabel: 'your function' });
const eUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const eAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const eMA = edge('e-ma', 'model', 'agent', { label: 'response', curve: -0.16 });
const eAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const eTA = edge('e-ta', 'tool', 'agent', { label: 'result', curve: 0.3 });
const eLOOP = edge('e-loop', 'agent', 'agent', { label: 'while true', curve: 1 });
const zLoop = zone('z-loop', 105, 25, 300, 340, 'THE AGENT LOOP');

/* ── l-loop ────────────────────────────────────────────────────────────── */

const loopLesson: Lesson = {
  id: 'l-loop',
  title: 'The loop exists at all',
  minutes: 8,
  summary:
    'There is no “agent” object in the API. An agent is a while-loop in your code: call the model, run the tools it asks for, feed results back, repeat until it answers.',
  code: [{ file: 'agent.ts', lang: 'ts', source: AGENT_TS }],
  sources: [
    { title: 'Claude Platform Docs — How tool use works (the agentic loop)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
    { title: 'Anthropic — Building effective agents (the augmented LLM loop)', url: 'https://www.anthropic.com/research/building-effective-agents' },
  ],
  steps: [
    {
      id: 'll-1',
      beat: 'problem',
      label: 'One call can’t act',
      description:
        'You ask for Tokyo’s weather. The model replies with prose — “I can’t check live weather” — because a single call is a text function, nothing more.',
      metrics: { turn: 1, toolCalls: 0, context: '58 tok', cost: '$0.0002' },
      scene: withStates(
        scene(u, ag, mo, tl, eUA, eAM, eMA, token('t-q', 'prompt', { on: 'e-am', t: 0.5 })),
        { user: 'active', 'e-ua': 'active', 'e-am': 'active', 'e-ma': 'active' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [20, 21, 24, 25, 26, 27, 28, 29] },
    },
    {
      id: 'll-2',
      beat: 'problem',
      label: 'The answer is dead text',
      description:
        'The reply lands in your app as a string and stops. No matter how capable the model sounds, one call is a dead end.',
      metrics: { turn: 1, toolCalls: 0, context: '104 tok', cost: '$0.0005' },
      scene: withStates(
        scene(
          u,
          ag,
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          token('t-dead', 'text', { at: 'agent', state: 'error' }),
          note('n0', 400, 300, 'One call, no follow-up: the task dies in a string.', {
            w: 210,
            state: 'error',
            title: 'Dead end',
          }),
        ),
        { agent: 'error' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [31, 33, 34] },
    },
    {
      id: 'll-3',
      beat: 'technique',
      label: 'Wrap the model in a while-loop',
      description:
        'The fix is embarrassingly small: keep calling the model until it signals it is done. That while-loop in your code is the “agent”.',
      metrics: { turn: 1, toolCalls: 0, context: '104 tok', cost: '$0.0005' },
      scene: withStates(scene(u, ag, mo, tl, eUA, eAM, eMA, eAT, eTA, zLoop, eLOOP), {
        agent: 'active',
        'e-loop': 'accent',
        mo: 'dim',
        tl: 'dim',
      }),
      codeRef: { file: 'agent.ts', highlightLines: [23, 49] },
    },
    {
      id: 'll-4',
      beat: 'technique',
      label: 'The model asks for a tool',
      description:
        'On the next call the model returns stop_reason: "tool_use" — a structured request to run get_weather({ city: "Tokyo" }).',
      metrics: { turn: 2, toolCalls: 1, context: '213 tok', cost: '$0.0012' },
      scene: withStates(
        scene(
          u,
          ag,
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zLoop,
          eLOOP,
          token('t-use', 'tool_use', { on: 'e-ma', t: 0.45 }),
          token('t-use2', 'tool_use', { on: 'e-at', t: 0.5 }),
        ),
        { mo: 'active', 'e-ma': 'active', 'e-at': 'active', tl: 'accent', agent: 'active' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [37, 38, 39] },
    },
    {
      id: 'll-5',
      beat: 'technique',
      label: 'You run the tool, return the result',
      description:
        'Your loop executes the function locally and appends a tool_result to the messages. The next model call sees the observation.',
      metrics: { turn: 2, toolCalls: 1, context: '318 tok', cost: '$0.0019' },
      scene: withStates(
        scene(
          u,
          ag,
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zLoop,
          eLOOP,
          token('t-res', 'tool_result', { on: 'e-ta', t: 0.5 }),
        ),
        { tl: 'success', 'e-ta': 'active', agent: 'active' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [39, 40, 41, 42, 43, 44, 45, 46, 47] },
    },
    {
      id: 'll-6',
      beat: 'technique',
      label: 'Second call: the answer',
      description:
        'With the weather in context, the model now answers for real and returns stop_reason: "end_turn". The loop exits.',
      metrics: { turn: 3, toolCalls: 1, context: '384 tok', cost: '$0.0024' },
      scene: withStates(
        scene(
          u,
          ag,
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zLoop,
          eLOOP,
          token('t-fin', 'text', { on: 'e-ma', t: 0.55 }, { state: 'success' }),
          token('t-fin2', 'answer', { at: 'user' }, { state: 'success' }),
        ),
        { 'e-ma': 'accent', u: 'success', agent: 'success' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [33, 34, 35] },
    },
    {
      id: 'll-7',
      beat: 'insight',
      label: 'It’s a cycle, not a pipeline',
      description:
        'Decide → act → observe → decide again. The loop runs until the model stops requesting tools. “An agent” is just this cycle plus your tools.',
      metrics: { turn: 3, toolCalls: 1, context: '384 tok', cost: '$0.0024' },
      scene: withStates(
        scene(
          u,
          ag,
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zLoop,
          eLOOP,
          note('n1', 470, 305, 'decide → act → observe → decide. The loop is the agent.', {
            w: 230,
            state: 'accent',
            title: 'The insight',
          }),
        ),
        { agent: 'accent', 'e-loop': 'accent', user: 'dim', tl: 'dim' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [23, 37, 39, 49] },
    },
    {
      id: 'll-8',
      beat: 'case',
      label: 'Real tasks spin many turns',
      description:
        'Give it a three-part errand and the loop fires the model four, eight, twenty times. Capability scales with turns — and so does cost and latency.',
      metrics: { turn: 9, toolCalls: 5, context: '2.1k tok', cost: '$0.014' },
      scene: withStates(
        scene(
          u,
          badge(ag, 'agent', '9'),
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zLoop,
          eLOOP,
          token('t-mid', 'tool_use', { on: 'e-ma', t: 0.45 }),
          note('n2', 470, 300, 'Turns are the unit of agent work. Watch the meter above.', {
            w: 220,
            state: 'accent',
            title: 'Scale',
          }),
        ),
        { agent: 'active', 'e-loop': 'active', mo: 'active' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [23, 24] },
    },
    {
      id: 'll-9',
      beat: 'recap',
      label: 'The loop in one picture',
      description:
        'Your while-loop owns execution; the model owns decisions; the messages array carries everything between them. That is the entire architecture.',
      metrics: { turn: 9, toolCalls: 5, context: '2.1k tok', cost: '$0.014' },
      scene: withStates(
        scene(
          u,
          ag,
          mo,
          tl,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zLoop,
          eLOOP,
          note('r1', 430, 240, 'Your code: the loop + execution.', { w: 200, title: '1 · You run' }),
          note('r2', 445, 315, 'stop_reason decides: loop or exit.', { w: 210, title: '2 · The exit' }),
          note('r3', 90, 300, 'messages carry all state.', { w: 190, title: '3 · The bus' }),
        ),
        { agent: 'accent', 'e-loop': 'accent' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [20, 23, 33] },
    },
  ],
};

/* ── l-tools ───────────────────────────────────────────────────────────── */

const toolsDef = `// tools.ts — the contract the model must follow
import { z } from "zod";

export const weatherSchema = z.object({
  city: z.string().min(1),
  unit: z.enum(["c", "f"]).default("c"),
});

export const tools = [{
  name: "get_weather",
  description: "Current weather for a city",
  input_schema: {
    type: "object",
    properties: {
      city: { type: "string" },
      unit: { type: "string", enum: ["c", "f"] },
    },
    required: ["city"],
  },
}];

// your side: parse the args, then execute
export async function runTool(name: string, args: unknown) {
  if (name !== "get_weather") throw new Error("no such tool");
  const { city, unit } = weatherSchema.parse(args); // validates
  return getWeather(city, unit);                    // runs locally
}
`;

const fu = node('user', 'user', 30, 190, 'You');
const fag = node('rect', 'agent', 145, 195, 'agent.ts', { sublabel: 'your while-loop' });
const fmo = node('cloud', 'model', 380, 60, 'Claude', { sublabel: 'the model' });
const ftl = node('rect', 'tool', 590, 205, 'get_weather', { sublabel: 'runs in your app' });
const feUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const feAM = edge('e-am', 'agent', 'model', { label: 'messages + tools', curve: -0.16 });
const feMA = edge('e-ma', 'model', 'agent', { label: 'tool_use', curve: -0.16 });
const feAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const feTA = edge('e-ta', 'tool', 'agent', { label: 'tool_result', curve: 0.3 });

const toolsLesson: Lesson = {
  id: 'l-tools',
  title: 'Teaching the model your tools',
  minutes: 7,
  summary:
    'Tools are declared up front, in the request: name, description, and a JSON schema for the arguments. The schema is the contract that makes tool_use reliable.',
  code: [{ file: 'agent.ts', lang: 'ts', source: AGENT_TS }, { file: 'tools.ts', lang: 'ts', source: toolsDef }],
  sources: [
    { title: 'Claude Platform Docs — Tool use overview (schemas, tool_choice)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview' },
    { title: 'Claude Platform Docs — How tool use works', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'ltool-1',
      beat: 'problem',
      label: 'Prose is a brittle interface',
      description:
        'Without declared tools, the model guesses at your function names and argument shapes from vibes. Sometimes it rhymes; usually it drifts.',
      metrics: { turn: 1, toolCalls: 0, context: '77 tok', cost: '$0.0006' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          edge('e-am2', 'agent', 'model', { label: 'messages only', curve: -0.16 }),
          feMA,
          feAT,
          feTA,
          token('t-guess', 'made-up args', { on: 'e-ma', t: 0.5 }, { state: 'error' }),
        ),
        { 'e-ma': 'error', fag: 'dim' },
      ),
      codeRef: { file: 'tools.ts', highlightLines: [15, 16] },
    },
    {
      id: 'ltool-2',
      beat: 'technique',
      label: 'Declare the tools in the request',
      description:
        'You attach a tools array — name, description, JSON schema — to every call. The model learns your function’s shape up front.',
      metrics: { turn: 1, toolCalls: 0, context: '77 tok', cost: '$0.0006' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          token('t-schema', 'tools[]', { on: 'e-am', t: 0.4 }),
          note('n1', 450, 290, 'name + description + input_schema travel with every request.', {
            w: 225,
            state: 'accent',
            title: 'The contract',
          }),
        ),
        { 'e-am': 'accent', agent: 'accent' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [5, 6, 7, 8, 9, 10, 11, 12, 13] },
    },
    {
      id: 'ltool-3',
      beat: 'technique',
      label: 'The model answers in structure',
      description:
        'Given a matching request, the model returns a tool_use block with arguments that fit the schema: { "city": "Tokyo" }.',
      metrics: { turn: 1, toolCalls: 1, context: '196 tok', cost: '$0.0011' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          token('t-use', '{"city":"Tokyo"}', { on: 'e-ma', t: 0.5 }),
        ),
        { fmo: 'active', 'e-ma': 'active', fag: 'accent' },
      ),
      codeRef: { file: 'tools.ts', highlightLines: [2, 3, 4, 5] },
    },
    {
      id: 'ltool-4',
      beat: 'technique',
      label: 'Validate, then execute',
      description:
        'Your side parses the arguments against the real schema before running anything. Bad arguments die here — not in production.',
      metrics: { turn: 1, toolCalls: 1, context: '265 tok', cost: '$0.0016' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          token('t-val', 'validate', { at: 'agent' }),
          note('n2', 450, 290, 'Schema in the request = a typed contract. Validate before you execute.', {
            w: 220,
            state: 'accent',
            title: 'Guard the door',
          }),
        ),
        { fag: 'active', ftl: 'accent' },
      ),
      codeRef: { file: 'tools.ts', highlightLines: [20, 21, 22, 23, 24] },
    },
    {
      id: 'ltool-5',
      beat: 'technique',
      label: 'Return the result into context',
      description:
        'The tool_result block carries the function’s output back into the messages array, addressed by tool_use id so the model can match them.',
      metrics: { turn: 2, toolCalls: 1, context: '342 tok', cost: '$0.0022' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          token('t-res', 'tool_result', { on: 'e-ta', t: 0.5 }),
          token('t-res2', 'tool_result', { at: 'agent', state: 'success' }),
        ),
        { ftl: 'success', 'e-ta': 'active', fag: 'active' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [40, 41, 42, 43, 44, 45, 46, 47] },
    },
    {
      id: 'ltool-6',
      beat: 'insight',
      label: 'The schema is a prompt too',
      description:
        'Descriptions steer tool choice; required fields steer argument quality. A good schema is documentation, validation, and prompt engineering in one object.',
      metrics: { turn: 2, toolCalls: 1, context: '342 tok', cost: '$0.0022' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          note('n3', 130, 295, 'name + description + schema = the model’s manual for your tool.', {
            w: 235,
            state: 'accent',
            title: 'Write it like docs',
          }),
        ),
        { fag: 'accent', fmo: 'accent', ftl: 'accent' },
      ),
      codeRef: { file: 'tools.ts', highlightLines: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] },
    },
    {
      id: 'ltool-7',
      beat: 'recap',
      label: 'Declare → validate → execute',
      description:
        'Tools make capability explicit and machine-checkable. Everything the model touches passes the schema first — that discipline is what makes the loop trustworthy.',
      metrics: { turn: 2, toolCalls: 1, context: '342 tok', cost: '$0.0022' },
      scene: withStates(
        scene(
          fu,
          fag,
          fmo,
          ftl,
          feUA,
          feAM,
          feMA,
          feAT,
          feTA,
          note('r1', 100, 300, 'Declare tools in the request.', { w: 195, title: '1 · Declare' }),
          note('r2', 300, 315, 'Validate args before executing.', { w: 195, title: '2 · Validate' }),
          note('r3', 505, 300, 'Return results into context.', { w: 200, title: '3 · Return' }),
        ),
        { fag: 'accent' },
      ),
      codeRef: { file: 'tools.ts', highlightLines: [20, 21, 22, 23, 24] },
    },
  ],
};

/* ── l-stop ────────────────────────────────────────────────────────────── */

const su = node('user', 'user', 30, 185, 'You');
const sag = node('rect', 'agent', 140, 190, 'agent.ts');
const smo = node('cloud', 'model', 375, 62, 'Claude');
const sbr = node('diamond', 'branch', 420, 250, 'stop_reason?', { w: 120, h: 78 });
const stl = node('rect', 'tool', 620, 205, 'tools', { sublabel: 'your functions' });
const seUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const seAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.15 });
const seMA = edge('e-ma', 'model', 'branch', { label: 'response' });
const seBack = edge('e-back', 'branch', 'agent', { label: 'tool_use → loop', curve: 0.35 });
const seExit = edge('e-exit', 'branch', 'agent', { label: 'end_turn → return', curve: -0.45, dashed: true });
const seAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const seTA = edge('e-ta', 'tool', 'agent', { label: 'result', curve: 0.3 });

const stopLesson: Lesson = {
  id: 'l-stop',
  title: 'Reading stop_reason',
  minutes: 6,
  summary:
    'One string in the response controls the whole loop: "tool_use" means keep going, "end_turn" means the model believes it is finished. Everything else (max_tokens, refusal) is a trap worth handling.',
  code: [{ file: 'agent.ts', lang: 'ts', source: AGENT_TS }],
  sources: [
    { title: 'Claude Platform Docs — How tool use works (loop keyed on stop_reason)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'lst-1',
      beat: 'problem',
      label: 'When do you stop calling?',
      description:
        'Your while(true) needs an exit. The model hides none: every response carries stop_reason, and your loop branches on it.',
      metrics: { turn: 1, toolCalls: 0, context: '58 tok', cost: '$0.0002' },
      scene: withStates(scene(su, sag, smo, sbr, stl, seUA, seAM, seMA, seBack, seExit, seAT, seTA), {
        sbr: 'accent',
      }),
      codeRef: { file: 'agent.ts', highlightLines: [33] },
    },
    {
      id: 'lst-2',
      beat: 'technique',
      label: 'tool_use → run tools, loop again',
      description:
        'stop_reason "tool_use" means the response contains tool_use blocks. Execute them, append tool_results, and go around again.',
      metrics: { turn: 2, toolCalls: 1, context: '213 tok', cost: '$0.0012' },
      scene: withStates(
        scene(
          su,
          sag,
          smo,
          sbr,
          stl,
          seUA,
          seAM,
          seMA,
          seBack,
          seExit,
          seAT,
          seTA,
          token('t-use', 'tool_use', { on: 'e-back', t: 0.5 }),
        ),
        { 'e-back': 'active', stl: 'accent', sag: 'active' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49] },
    },
    {
      id: 'lst-3',
      beat: 'technique',
      label: 'end_turn → return the answer',
      description:
        'stop_reason "end_turn" means the model considers the task complete. Return res.content — that is the final answer.',
      metrics: { turn: 3, toolCalls: 1, context: '384 tok', cost: '$0.0024' },
      scene: withStates(
        scene(
          su,
          sag,
          smo,
          sbr,
          stl,
          seUA,
          seAM,
          seMA,
          seBack,
          seExit,
          seAT,
          seTA,
          token('t-fin', 'end_turn', { on: 'e-exit', t: 0.5 }, { state: 'success' }),
          token('t-fin2', 'answer', { at: 'user' }, { state: 'success' }),
        ),
        { 'e-exit': 'success', su: 'success' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [33, 34, 35] },
    },
    {
      id: 'lst-4',
      beat: 'insight',
      label: 'One string runs the whole show',
      description:
        'The entire agent architecture hangs on this branch. The model decides when it is done; your loop respects that — or guards it.',
      metrics: { turn: 3, toolCalls: 1, context: '384 tok', cost: '$0.0024' },
      scene: withStates(
        scene(
          su,
          sag,
          smo,
          sbr,
          stl,
          seUA,
          seAM,
          seMA,
          seBack,
          seExit,
          seAT,
          seTA,
          note('n1', 560, 300, 'The model proposes; the loop disposes.', {
            w: 180,
            state: 'accent',
            title: 'Who decides?',
          }),
        ),
        { sbr: 'accent', smo: 'accent', user: 'dim', stl: 'dim' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [23, 33] },
    },
    {
      id: 'lst-5',
      beat: 'case',
      label: 'max_tokens: the silent truncation',
      description:
        'Hit the output cap and stop_reason becomes "max_tokens" — you get a half-answer, no tool_use, no error. Naive loops spin forever; handle it explicitly.',
      metrics: { turn: 4, toolCalls: 1, context: '402 tok', cost: '$0.0026' },
      scene: withStates(
        scene(
          su,
          sag,
          smo,
          sbr,
          stl,
          seUA,
          seAM,
          seMA,
          seBack,
          seExit,
          seAT,
          seTA,
          token('t-cut', 'max_tokens', { on: 'e-ma', t: 0.5 }, { state: 'error' }),
          note('n2', 560, 295, 'Neither branch fires — an unhandled loop exit. Guard it.', {
            w: 190,
            state: 'error',
            title: 'Trap',
          }),
        ),
        { smo: 'error', 'e-ma': 'error' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [26, 33] },
    },
    {
      id: 'lst-6',
      beat: 'recap',
      label: 'Branch deliberately',
      description:
        'Treat stop_reason as a switch with a default case: tool_use keeps the loop alive, end_turn returns, and everything else is an explicit error you designed for.',
      metrics: { turn: 4, toolCalls: 1, context: '402 tok', cost: '$0.0026' },
      scene: withStates(
        scene(
          su,
          sag,
          smo,
          sbr,
          stl,
          seUA,
          seAM,
          seMA,
          seBack,
          seExit,
          seAT,
          seTA,
          note('r1', 90, 300, 'tool_use → execute + loop.', { w: 190, title: '1 · Continue' }),
          note('r2', 290, 315, 'end_turn → return.', { w: 170, title: '2 · Finish' }),
          note('r3', 460, 300, 'else → explicit guard.', { w: 180, title: '3 · Default' }),
        ),
        { sbr: 'accent' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [33, 34, 35, 37, 49] },
    },
  ],
};

/* ── l-errors ──────────────────────────────────────────────────────────── */

const ERR_AGENT = `// errors.ts — failures are just more context
async function runToolSafe(name: string, args: Record<string, unknown>) {
  try {
    return await runTool(name, args);
  } catch (err) {
    // do NOT throw — tell the model what happened instead
    return {
      type: "tool_result",
      is_error: true,
      content: "get_weather failed: " + (err as Error).message,
    };
  }
}

export async function runAgent(userMessage: string) {
  const messages = [{ role: "user", content: userMessage }];
  while (true) {
    const res = await client.messages.create({ tools, messages });
    messages.push({ role: "assistant", content: res.content });
    if (res.stop_reason === "end_turn") return res.content;

    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      const result = await runToolSafe(block.name, block.input);
      messages.push({ role: "user", content: result });
    }
  }
}
`;

const eu = node('user', 'user', 30, 185, 'You');
const eag = node('rect', 'agent', 145, 195, 'agent.ts', { sublabel: 'try / catch' });
const emo = node('cloud', 'model', 380, 60, 'Claude');
const etl = node('rect', 'tool', 590, 205, 'get_weather', { sublabel: 'can fail' });
const eeUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const eeAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const eeMA = edge('e-ma', 'model', 'agent', { label: 'tool_use', curve: -0.16 });
const eeAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const eeTA = edge('e-ta', 'tool', 'agent', { label: 'error text', curve: 0.3 });
const ez = zone('z-loop', 105, 25, 300, 340, 'THE AGENT LOOP');

const errorsLesson: Lesson = {
  id: 'l-errors',
  title: 'Errors are just more context',
  minutes: 6,
  summary:
    'When a tool fails, don’t crash and don’t hide it: return the error as a tool_result. The model can read the stack trace and fix its own arguments — usually in one retry.',
  code: [{ file: 'errors.ts', lang: 'ts', source: ERR_AGENT }],
  sources: [
    { title: 'Claude Platform Docs — Tool use: how it works (is_error)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
    { title: 'Claude Platform Docs — API errors (HTTP semantics)', url: 'https://platform.claude.com/docs/en/api/errors' },
  ],
  steps: [
    {
      id: 'le-1',
      beat: 'problem',
      label: 'The tool throws',
      description:
        'The weather API is down: HTTP 500. A naive agent crashes mid-loop — or worse, swallows the error and lets the model believe the tool never ran.',
      metrics: { turn: 2, toolCalls: 2, context: '265 tok', cost: '$0.0016' },
      scene: withStates(
        scene(eu, eag, emo, etl, eeUA, eeAM, eeMA, eeAT, eeTA, token('t-err', '500', { on: 'e-ta', t: 0.5 }, { state: 'error' })),
        { etl: 'error', 'e-ta': 'error' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [1, 2, 3, 4] },
    },
    {
      id: 'le-2',
      beat: 'technique',
      label: 'Catch it, return it as context',
      description:
        'Your catch block returns a tool_result with is_error: true and the failure message. Nothing throws; the loop keeps its shape.',
      metrics: { turn: 2, toolCalls: 2, context: '289 tok', cost: '$0.0018' },
      scene: withStates(
        scene(
          eu,
          eag,
          emo,
          etl,
          eeUA,
          eeAM,
          eeMA,
          eeAT,
          eeTA,
          token('t-err', '500', { on: 'e-ta', t: 0.5 }, { state: 'error' }),
          token('t-ctx', 'error → context', { at: 'agent', state: 'accent' }),
        ),
        { eag: 'accent', etl: 'error' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [5, 6, 7, 8, 9, 10] },
    },
    {
      id: 'le-3',
      beat: 'technique',
      label: 'The model reads the trace and adapts',
      description:
        'Next turn, the model sees the error in context and self-corrects: it retries, trims the arguments, or picks a different tool.',
      metrics: { turn: 3, toolCalls: 3, context: '356 tok', cost: '$0.0023' },
      scene: withStates(
        scene(
          eu,
          eag,
          emo,
          etl,
          eeUA,
          eeAM,
          eeMA,
          eeAT,
          eeTA,
          ez,
          token('t-fix', 'adjusted args', { on: 'e-ma', t: 0.5 }, { state: 'accent' }),
        ),
        { emo: 'active', 'e-ma': 'accent', eag: 'active' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [22, 23, 24, 25] },
    },
    {
      id: 'le-4',
      beat: 'technique',
      label: 'Retry succeeds',
      description:
        'The corrected call returns real data. One failed turn cost pennies; hiding it would have cost the whole task.',
      metrics: { turn: 4, toolCalls: 3, context: '431 tok', cost: '$0.0029' },
      scene: withStates(
        scene(
          eu,
          eag,
          emo,
          etl,
          eeUA,
          eeAM,
          eeMA,
          eeAT,
          eeTA,
          ez,
          token('t-ok', 'tool_result', { on: 'e-ta', t: 0.5 }, { state: 'success' }),
        ),
        { etl: 'success', 'e-ta': 'active' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [2, 3] },
    },
    {
      id: 'le-5',
      beat: 'insight',
      label: 'A failed turn is just a turn',
      description:
        'Errors stop being exceptions and become observations — another message in the array the model can reason over. Resilience is a data-structure decision.',
      metrics: { turn: 4, toolCalls: 3, context: '431 tok', cost: '$0.0029' },
      scene: withStates(
        scene(
          eu,
          eag,
          emo,
          etl,
          eeUA,
          eeAM,
          eeMA,
          eeAT,
          eeTA,
          ez,
          note('n1', 440, 300, 'The context window is your error log. Let the model read it.', {
            w: 225,
            state: 'accent',
            title: 'Reframe',
          }),
        ),
        { eag: 'accent', user: 'dim' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [6, 7, 8] },
    },
    {
      id: 'le-6',
      beat: 'case',
      label: 'Same error, four times',
      description:
        'Push it: the tool fails identically and the model retries identically. Without a turn budget or repeat-detection, resilience becomes a doom loop.',
      metrics: { turn: 7, toolCalls: 6, context: '1.4k tok', cost: '$0.011' },
      scene: withStates(
        scene(
          eu,
          badge(eag, 'agent', '7'),
          emo,
          badge(etl, 'tool', '×4'),
          eeUA,
          eeAM,
          eeMA,
          eeAT,
          eeTA,
          ez,
          token('t-storm', 'retry', { on: 'e-at', t: 0.5 }, { state: 'error' }),
          note('n2', 440, 295, 'Cap max turns; detect repeated identical calls. Chapter 5 covers this.', {
            w: 225,
            state: 'error',
            title: 'The limit',
          }),
        ),
        { etl: 'error', eag: 'error', 'e-at': 'error' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [19, 20, 21] },
    },
    {
      id: 'le-7',
      beat: 'recap',
      label: 'Fail forward',
      description:
        'Catch → return as tool_result → let the model adapt → cap the retries. Four small moves turn brittle loops into robust ones.',
      metrics: { turn: 7, toolCalls: 6, context: '1.4k tok', cost: '$0.011' },
      scene: withStates(
        scene(
          eu,
          eag,
          emo,
          etl,
          eeUA,
          eeAM,
          eeMA,
          eeAT,
          eeTA,
          ez,
          note('r1', 95, 300, 'Never throw across the loop.', { w: 195, title: '1 · Catch' }),
          note('r2', 300, 315, 'Errors enter context as data.', { w: 195, title: '2 · Surface' }),
          note('r3', 505, 300, 'Cap the retries.', { w: 170, title: '3 · Bound' }),
        ),
        { eag: 'accent' },
      ),
      codeRef: { file: 'errors.ts', highlightLines: [1, 5, 6, 10, 11] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-loop',
  title: 'The Loop',
  blurb: 'The while-loop behind every agent: decide, act, observe, repeat.',
  lessons: [loopLesson, toolsLesson, stopLesson, errorsLesson],
};
