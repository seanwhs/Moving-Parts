/**
 * The homepage teaser: a 6-step mini rendition of the agent loop from the
 * exemplar course. Self-contained so the hero stays out of the heavy
 * course chunks.
 */
import { edge, node, note, scene, show, token, withStates, zone } from './scene-kit';
import type { DiagramStep } from './types';

const user = node('user', 'user', 30, 180, 'You');
const agent = node('rect', 'agent', 140, 185, 'agent.ts', { sublabel: 'your while-loop' });
const model = node('cloud', 'model', 380, 55, 'Claude', { sublabel: 'the model' });
const tool = node('rect', 'tool', 600, 195, 'get_weather', { sublabel: 'your function' });

const eUA = edge('e-ua', 'user', 'agent', { label: 'message' });
const eAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.18 });
const eMA = edge('e-ma', 'model', 'agent', { label: 'response', curve: -0.18 });
const eAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const eTA = edge('e-ta', 'tool', 'agent', { label: 'result', curve: 0.35 });

export const teaserSteps: DiagramStep[] = [
  {
    id: 'tz-1',
    beat: 'problem',
    label: 'One call, one answer',
    description:
      'You send a question to the model. It answers with text — "I can\'t check live weather" — and stops.',
    metrics: { turn: 1, toolCalls: 0, context: '58 tok', cost: '$0.0002' },
    scene: withStates(
      scene(
        user,
        agent,
        model,
        eUA,
        eAM,
        eMA,
        token('t-q', 'prompt', { on: 'e-ua', t: 0.5 }),
        token('t-q2', 'prompt', { on: 'e-am', t: 0.5 }),
        token('t-a', 'text', { on: 'e-ma', t: 0.55 }),
      ),
      { user: 'active', 'e-ua': 'active', 'e-am': 'active', 'e-ma': 'active' },
    ),
    codeRef: { file: 'raw-call.ts', highlightLines: [6, 7, 8, 9] },
  },
  {
    id: 'tz-2',
    beat: 'problem',
    label: 'Dead text can\'t press Enter',
    description:
      'The answer sits in your app as a string. Even if it says "I would call get_weather", nothing executes it.',
    metrics: { turn: 1, toolCalls: 0, context: '96 tok', cost: '$0.0004' },
    scene: withStates(
      scene(
        user,
        agent,
        model,
        tool,
        eUA,
        eAM,
        eMA,
        eAT,
        eTA,
        token('t-dead', 'text', { at: 'agent' }),
        note('n1', 380, 300, 'The model can only produce text. Acting is your job.', {
          w: 210,
          state: 'error',
          title: 'The gap',
        }),
      ),
      { agent: 'accent' },
    ),
    codeRef: { file: 'raw-call.ts', highlightLines: [11, 12] },
  },
  {
    id: 'tz-3',
    beat: 'technique',
    label: 'Wrap the model in a while-loop',
    description:
      'Your code calls the model again and again, feeding each response back in until the model says it is done.',
    metrics: { turn: 1, toolCalls: 0, context: '96 tok', cost: '$0.0004' },
    scene: show(
      withStates(
        scene(
          user,
          agent,
          model,
          tool,
          eUA,
          eAM,
          eMA,
          eAT,
          eTA,
          zone('z-loop', 100, 40, 300, 330, 'THE AGENT LOOP'),
          edge('e-loop', 'agent', 'agent', { label: 'while true', curve: 1, state: 'accent' }),
        ),
        { agent: 'active', 'e-loop': 'accent', model: 'dim' },
      ),
      'z-loop',
    ),
    codeRef: { file: 'agent.ts', highlightLines: [15, 16] },
  },
  {
    id: 'tz-4',
    beat: 'technique',
    label: 'The model asks for a tool',
    description:
      'Instead of prose, the model returns a structured tool_use request: run get_weather with { city: "Tokyo" }.',
    metrics: { turn: 2, toolCalls: 1, context: '213 tok', cost: '$0.0012' },
    scene: withStates(
      scene(
        user,
        agent,
        model,
        tool,
        eUA,
        eAM,
        eMA,
        eAT,
        eTA,
        zone('z-loop', 100, 40, 300, 330, 'THE AGENT LOOP'),
        edge('e-loop', 'agent', 'agent', { label: 'while true', curve: 1 }),
        token('t-use', 'tool_use', { on: 'e-ma', t: 0.5 }),
        token('t-use2', 'tool_use', { on: 'e-at', t: 0.5 }),
      ),
      { model: 'active', 'e-ma': 'active', 'e-at': 'active', tool: 'accent' },
    ),
    codeRef: { file: 'agent.ts', highlightLines: [21, 22, 23, 24, 25, 26, 27] },
  },
  {
    id: 'tz-5',
    beat: 'technique',
    label: 'You run it and feed the result back',
    description:
      'Your while-loop executes the function and appends the result to the conversation. The next model call can use it.',
    metrics: { turn: 2, toolCalls: 1, context: '318 tok', cost: '$0.0019' },
    scene: withStates(
      scene(
        user,
        agent,
        model,
        tool,
        eUA,
        eAM,
        eMA,
        eAT,
        eTA,
        zone('z-loop', 100, 40, 300, 330, 'THE AGENT LOOP'),
        edge('e-loop', 'agent', 'agent', { label: 'while true', curve: 1 }),
        token('t-res', 'tool_result', { on: 'e-ta', t: 0.5 }),
      ),
      { tool: 'success', 'e-ta': 'active', agent: 'active' },
    ),
    codeRef: { file: 'agent.ts', highlightLines: [28, 29, 30, 31, 32, 33] },
  },
  {
    id: 'tz-6',
    beat: 'insight',
    label: 'It\'s a cycle, not a pipeline',
    description:
      'Decide → act → observe → decide again. The loop runs until the model returns a final answer instead of a tool request.',
    metrics: { turn: 3, toolCalls: 1, context: '384 tok', cost: '$0.0024' },
    scene: withStates(
      scene(
        user,
        agent,
        model,
        tool,
        eUA,
        eAM,
        eMA,
        eAT,
        eTA,
        zone('z-loop', 100, 40, 300, 330, 'THE AGENT LOOP'),
        edge('e-loop', 'agent', 'agent', { label: 'while true', curve: 1, state: 'accent' }),
        token('t-final', 'text', { on: 'e-ma', t: 0.55 }, { state: 'success' }),
        note('n2', 470, 320, 'The same loop scales from "check the weather" to shipping a feature.', {
          w: 230,
          state: 'accent',
          title: 'One idea',
        }),
      ),
      { agent: 'success', 'e-ma': 'accent', user: 'success' },
    ),
    codeRef: { file: 'agent.ts', highlightLines: [17, 18, 19] },
  },
];
