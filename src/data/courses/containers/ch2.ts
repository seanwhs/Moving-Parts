/**
 * Course: From Code to Container (bespoke build, systems track).
 * Chapter 2 - Images & Layers: the image as a stack of shared diffs, the
 * writable top layer, and the build cache you order into existence.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const DOCKERFILE = `# Dockerfile - each instruction that changes state becomes one layer
FROM debian:12-slim                  # layer 1: the base (~75 MB)
COPY requirements.txt .
RUN pip install -r requirements.txt  # layer 2: dependencies
COPY src/ /app/                      # layer 3: your code

# the image is the stack; running it adds ONE writable layer:
#   docker run: every write lands in the container layer
#   delete a file? a whiteout hides it - the bytes stay below

# identical layers are stored and pulled once, whatever uses them
docker images --digests | head -3
docker history debian:12-slim        # per-layer sizes, line by line

# pin the base by digest so "latest" cannot drift under you
`;

const DOCKERFILE_CACHE = `# Dockerfile - order steps least-likely-to-change first
FROM python:3.12-slim

# step 3: changes only when dependencies change
COPY requirements.txt .
RUN pip install -r requirements.txt      # the expensive one

# step 5: changes on every commit
COPY src/ /app/
CMD ["python", "/app/main.py"]

# the anti-pattern - one cache buster kills everything below it:
#   COPY . .
#   RUN pip install -r requirements.txt

# multi-stage: build fat, ship slim
FROM node:22 AS build
RUN npm ci && npm run build
FROM nginx:alpine
COPY --from=build /dist /usr/share/nginx/html
`;

/* ── s-cn-3: The layer stack ───────────────────────────────────────────── */

const l3l1 = node('doc', 'l1', 120, 330, 'debian base', { w: 200, h: 56, sublabel: 'layer 1 · 75 MB' });
const l3l1Digest = node('doc', 'l1', 120, 330, 'debian base', { w: 200, h: 56, sublabel: 'layer 1 · 75 MB', badge: 'sha256:9c...' });
const l3l2 = node('doc', 'l2', 120, 255, 'pip deps', { w: 200, h: 56, sublabel: 'layer 2 · 48 MB' });
const l3l2Fat = node('doc', 'l2', 120, 255, 'pip deps', { w: 200, h: 56, sublabel: 'layer 2 · 580 MB' });
const l3l3 = node('doc', 'l3', 120, 180, 'app code', { w: 200, h: 56, sublabel: 'layer 3 · 2 MB' });
const l3l3Leak = node('doc', 'l3', 120, 180, 'app code', { w: 200, h: 56, sublabel: 'layer 3 · holds .env' });
const l3wl = node('doc', 'wl', 120, 95, 'writable layer', { w: 200, h: 56, sublabel: 'container only' });
const l3c1 = node('rect', 'c1', 480, 60, 'container A', { w: 150, h: 64, sublabel: 'shop cart' });
const l3c2 = node('rect', 'c2', 480, 170, 'container B', { w: 150, h: 64, sublabel: 'blog' });
const l3diskVM = node('db', 'disk', 480, 300, 'disk', { w: 140, badge: '2.1 GB used' });
const l3diskLean = node('db', 'disk', 480, 300, 'disk', { w: 140, badge: '125 MB used' });
const l3diskFat = node('db', 'disk', 480, 300, 'disk', { w: 140, badge: '657 MB used' });
const l3eRA = edge('e-ra', 'l3', 'c1', { label: 'reads below', dashed: true });
const l3eWA = edge('e-wa', 'wl', 'c1', { label: 'writes' });
const l3eRB = edge('e-rb', 'l3', 'c2', { label: 'reads below', dashed: true });

const layersLesson: Lesson = {
  id: 's-cn-3',
  title: 'The layer stack',
  minutes: 6,
  summary:
    'An image is a stack of content-addressed read-only layers shared by every container, with one thin writable layer on top where all writes land.',
  code: [{ file: 'Dockerfile', lang: 'bash', source: DOCKERFILE }],
  sources: [
    { title: 'Docker overview', url: 'https://docs.docker.com/get-started/docker-overview/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Layers', cost: 'Image size' },
  steps: [
    {
      id: 'cn3-1',
      beat: 'problem',
      label: 'Ship the whole machine',
      description:
        'Your app needs an OS, libraries, and code. The classic answer - a machine image per copy - measures gigabytes and minutes.',
      metrics: { context: 'layers: 0', cost: '2.1 GB' },
      scene: withStates(
        scene(
          l3diskVM,
          note('n1', 60, 160, 'The classic answer: a machine image per copy. Gigabytes, minutes.', { w: 270, title: 'The cost' }),
        ),
        {},
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [1, 2] },
    },
    {
      id: 'cn3-2',
      beat: 'technique',
      label: 'A layer is a diff',
      description:
        'An image is a stack of layers, and each layer stores only what its step changed relative to the one below. One Dockerfile line that changes state: one layer.',
      metrics: { context: 'layers: 1', cost: '75 MB' },
      scene: badge(
        withStates(
          scene(
            l3l1, l3diskLean,
            note('n2', 60, 160, 'Each layer stores only what its instruction changed relative to below.', { w: 270, title: 'Diff' }),
          ),
          { l1: 'accent' },
        ),
        'disk', '75 MB used',
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [2, 3] },
    },
    {
      id: 'cn3-3',
      beat: 'technique',
      label: 'Base, deps, app',
      description:
        'The base is the OS, the deps layer adds wheels, the app layer adds your code: rarely-changing at the bottom, always-changing on top.',
      metrics: { context: 'layers: 3', cost: '125 MB' },
      scene: withStates(
        scene(
          l3l1, l3l2, l3l3, l3diskLean,
          note('n3', 60, 160, 'Rarely-changing at the bottom, always-changing on top.', { w: 240, title: 'Order' }),
        ),
        { l2: 'accent', l3: 'accent', l1: 'dim' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [3, 5] },
    },
    {
      id: 'cn3-4',
      beat: 'technique',
      label: 'Read-only, and shared',
      description:
        'Layers below the top are immutable and deduplicated: every image with debian:12-slim stores those bytes once, whatever it adds above.',
      metrics: { context: 'layers: 3', cost: '125 MB' },
      scene: withStates(
        scene(
          l3l1, l3l2, l3l3, l3c1, l3diskLean, l3eRA,
          note('n4', 350, 240, 'Identical layers are stored once, whatever uses them above.', { w: 235, title: 'Share' }),
        ),
        { c1: 'accent', l1: 'success', l2: 'success', l3: 'success' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [11, 12] },
    },
    {
      id: 'cn3-5',
      beat: 'technique',
      label: 'One writable layer on top',
      description:
        'Running adds a single writable layer. Writes land there - the stack below never changes, which is what makes it shareable.',
      metrics: { context: 'layers: 4', cost: '+ writes' },
      scene: withStates(
        scene(
          l3l1, l3l2, l3l3, l3wl, l3c1, l3diskLean, l3eRA, l3eWA,
          token('t-w', 'write', { at: 'c1' }, { state: 'accent' }),
          note('n5', 350, 240, 'Writes land in the container layer; the stack below never changes.', { w: 240, title: 'CoW' }),
        ),
        { wl: 'accent', c1: 'active' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [7, 9] },
    },
    {
      id: 'cn3-6',
      beat: 'technique',
      label: 'Same stack, own top layer',
      description:
        'Container B mounts the identical base, deps, and app, and gets its own writable layer: two services, one copy of the heavy layers.',
      metrics: { context: 'layers: 3 + 2', cost: '125 MB' },
      scene: badge(
        withStates(
          scene(
            l3l1, l3l2, l3l3, l3wl, l3c1, l3c2, l3diskLean, l3eRA, l3eWA, l3eRB,
            note('n6', 350, 240, 'Container B mounts the identical stack and gets its own writable top.', { w: 245, title: 'Share' }),
          ),
          { c2: 'accent', l1: 'success', l2: 'success', l3: 'success' },
        ),
        'c2', 'own top layer',
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [11, 12] },
    },
    {
      id: 'cn3-7',
      beat: 'technique',
      label: 'Deletes are whiteouts',
      description:
        'rm in the container hides the file with a whiteout marker in the writable layer. The bytes below remain: images only grow by stacking.',
      metrics: { context: 'layers: 4', cost: '+ writes' },
      scene: withStates(
        scene(
          l3l1, l3l2, l3l3, l3wl, l3c1, l3c2, l3diskLean, l3eWA,
          token('t-rm', 'rm tmp.db', { at: 'wl' }, { state: 'active' }),
          note('n7', 350, 240, 'A whiteout hides the file; the bytes remain in layer 3 below.', { w: 235, state: 'error', title: 'Whiteout' }),
        ),
        { wl: 'active' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [9] },
    },
    {
      id: 'cn3-8',
      beat: 'insight',
      label: 'The digest is the identity',
      description:
        'Each layer is content-addressed by its hash: pull, cache, and verify all key off the digest, so identical layers are downloaded and stored exactly once.',
      metrics: { context: 'digests', cost: '125 MB' },
      scene: withStates(
        scene(
          l3l1Digest, l3l2, l3l3, l3wl, l3c1, l3c2, l3diskLean, l3eRA, l3eWA, l3eRB,
          note('n8', 350, 240, 'Content-addressed layers: pull, cache, and verify key off the digest.', { w: 245, state: 'accent', title: 'Digest' }),
        ),
        { l1: 'accent' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [12, 13] },
    },
    {
      id: 'cn3-9',
      beat: 'case',
      label: 'One fat layer drags every pull',
      description:
        'Sweep the apt cache into the same RUN as the install and the deps layer becomes 580 MB: every machine that ever pulls this image pays forever.',
      metrics: { context: 'layers: 3', cost: '580 MB' },
      scene: withStates(
        scene(
          l3l1, l3l2Fat, l3l3, l3c1, l3c2, l3diskFat, l3eRA, l3eRB,
          note('n9', 350, 240, 'Sweep the apt cache into the RUN and every future pull pays 580 MB.', { w: 245, state: 'error', title: 'Fat layer' }),
        ),
        { l2: 'error' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [4] },
    },
    {
      id: 'cn3-10',
      beat: 'case',
      label: 'Secrets baked below',
      description:
        'COPY the .env, RUN with it, then rm it in the next layer: the file still exists one layer down. Anyone with the image can read it.',
      metrics: { context: 'layers: 3', cost: 'secret leaked' },
      scene: withStates(
        scene(
          l3l1, l3l2, l3l3Leak, l3wl, l3c1, l3diskLean, l3eWA,
          note('n10', 350, 240, 'COPY the .env, then rm it next layer: the file still exists below.', { w: 240, state: 'error', title: 'Leak' }),
        ),
        { l3: 'error' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [5, 9] },
    },
    {
      id: 'cn3-11',
      beat: 'recap',
      label: 'Stack, share, writable top',
      description:
        'Order layers rare-to-frequent, keep the writable top thin, and never bake secrets below: the stack is the distribution format and the cache key.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          l3l1, l3l2, l3l3, l3wl, l3c1, l3c2, l3diskLean, l3eRA, l3eWA, l3eRB,
          note('r1', 350, 20, 'Layers are shared diffs; the writable top is disposable; secrets never belong below.', { w: 250, title: 'Recall' }),
        ),
        { l1: 'success', l2: 'success', l3: 'success', c1: 'success', c2: 'success' },
      ),
      codeRef: { file: 'Dockerfile', highlightLines: [2, 11] },
    },
  ],
};

/* ── s-cn-4: Caching builds ────────────────────────────────────────────── */

const c4bld = node('rect', 'bld', 40, 175, 'docker build', { w: 135, h: 70, sublabel: 'BuildKit' });
const c4s1 = node('rect', 's1', 280, 35, 'FROM base', { w: 190, h: 52 });
const c4s2 = node('rect', 's2', 280, 110, 'COPY reqs', { w: 190, h: 52 });
const c4s3 = node('rect', 's3', 280, 185, 'RUN pip install', { w: 190, h: 52, sublabel: 'the expensive one' });
const c4s4 = node('rect', 's4', 280, 260, 'COPY src', { w: 190, h: 52 });
const c4s5 = node('rect', 's5', 280, 335, 'CMD', { w: 190, h: 52 });
const c4eB = edge('e-b', 'bld', 's1', { label: 'step 1' });
const c4e12 = edge('e-12', 's1', 's2', { label: 'step 2' });
const c4e23 = edge('e-23', 's2', 's3', { label: 'step 3' });
const c4e34 = edge('e-34', 's3', 's4', { label: 'step 4' });
const c4e45 = edge('e-45', 's4', 's5', { label: 'step 5' });
const c4bs = node('rect', 'bs', 480, 185, 'build stage', { w: 150, h: 70, sublabel: 'node + compilers' });

const cacheLesson: Lesson = {
  id: 's-cn-4',
  title: 'Caching builds',
  minutes: 5,
  summary:
    'The build cache reuses every step above the first change, so ordering a Dockerfile from least to most likely to change is the whole optimization.',
  code: [{ file: 'Dockerfile.cache', lang: 'bash', source: DOCKERFILE_CACHE }],
  sources: [
    { title: 'Docker overview', url: 'https://docs.docker.com/get-started/docker-overview/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Cache', cost: 'Rebuild' },
  steps: [
    {
      id: 'cn4-1',
      beat: 'problem',
      label: 'Ninety seconds per commit',
      description:
        'Every push rebuilds all five steps: base, deps, install, copy, cmd. The CI queue backs up and nobody ships small fixes.',
      metrics: { context: 'cache: 0', cost: '90 s' },
      scene: withStates(
        scene(
          c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45,
          note('n1', 480, 352, 'Every push rebuilds all five steps; the CI queue backs up.', { w: 240, title: 'The tax' }),
        ),
        { bld: 'active', s1: 'dim', s2: 'dim', s3: 'dim', s4: 'dim', s5: 'dim' },
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [1, 2] },
    },
    {
      id: 'cn4-2',
      beat: 'technique',
      label: 'The cache key is the parent',
      description:
        'A step hits cache when its instruction and its parent layer are unchanged. Hits are free: the layer is reused, not rebuilt.',
      metrics: { context: 'cache', cost: '90 s -> 12 s' },
      scene: badge(
        withStates(
          scene(
            c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45,
            token('t-c', 'hit', { on: 'e-b', t: 0.5 }, { state: 'accent' }),
            note('n2', 480, 352, 'A step hits cache when its instruction and parent layer are unchanged.', { w: 245, title: 'The key' }),
          ),
          { s1: 'accent', 'e-b': 'active' },
        ),
        's1', 'cached',
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [2] },
    },
    {
      id: 'cn4-3',
      beat: 'technique',
      label: 'Hits walk down, stop at change',
      description:
        'The cache is a chain: the first changed instruction invalidates itself and everything after it. Above the change, everything is reused.',
      metrics: { context: 'cache', cost: '12 s' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45,
                token('t-c', 'hit', { on: 'e-45', t: 0.5 }, { state: 'accent' }),
                note('n3', 480, 352, 'The first changed instruction invalidates itself and everything after.', { w: 250, title: 'The chain' }),
              ),
              { s2: 'success', s3: 'success', s4: 'accent', 'e-34': 'error' },
            ),
            's2', 'cached',
          ),
          's3', 'cached',
        ),
        's4', 'rebuilt',
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [5, 9] },
    },
    {
      id: 'cn4-4',
      beat: 'case',
      label: 'One line of app code',
      description:
        'Editing src/main.py changes step 4 only: steps 1-3 are reused, 4 and 5 rebuild. Twelve seconds instead of ninety.',
      metrics: { context: 'cache', cost: '12 s' },
      scene: badge(
        badge(
          badge(
            badge(
              badge(
                withStates(
                  scene(
                    c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45,
                    note('n4', 480, 352, 'Edit src/main.py: steps 1-3 reused, 4-5 rebuilt. Twelve seconds.', { w: 240, title: 'Code change' }),
                  ),
                  { s1: 'success', s2: 'success', s3: 'success', s4: 'accent', s5: 'accent' },
                ),
                's1', 'reused',
              ),
              's2', 'reused',
            ),
            's3', 'reused',
          ),
          's4', 'rebuilt',
        ),
        's5', 'rebuilt',
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [9, 10] },
    },
    {
      id: 'cn4-5',
      beat: 'case',
      label: 'One line of requirements',
      description:
        'Editing requirements.txt changes step 2: the expensive pip install reruns, and everything below with it. Seventy-five seconds again.',
      metrics: { context: 'cache', cost: '75 s' },
      scene: badge(
        badge(
          badge(
            badge(
              withStates(
                scene(
                  c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45,
                  note('n5', 480, 352, 'requirements.txt changed: the expensive pip step reruns with everything below.', { w: 250, state: 'error', title: 'Deps change' }),
                ),
                { s1: 'success', s2: 'error', s3: 'error', s4: 'error', s5: 'error', 'e-12': 'error' },
              ),
              's1', 'reused',
            ),
            's2', 'rebuilt',
          ),
          's3', 'rebuilt',
        ),
        's4', 'rebuilt',
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [5, 6] },
    },
    {
      id: 'cn4-6',
      beat: 'technique',
      label: 'Split the COPY: deps alone',
      description:
        'Copy requirements.txt alone, install, then copy the code: the dependency layer now caches across every code-only commit.',
      metrics: { context: 'cache', cost: '12 s' },
      scene: badge(
        withStates(
          scene(
            c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45,
            token('t-c', 'hit', { on: 'e-23', t: 0.5 }, { state: 'success' }),
            note('n6', 480, 352, 'Copy requirements alone, install, then copy code: deps cache across commits.', { w: 250, title: 'The fix' }),
          ),
          { s2: 'accent', 'e-23': 'active' },
        ),
        's2', 'reqs only',
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [4, 6] },
    },
    {
      id: 'cn4-7',
      beat: 'technique',
      label: 'Multi-stage: build fat, ship slim',
      description:
        'Compile in a builder stage with every tool, then COPY the artifact into a slim final image: the compilers never ship to production.',
      metrics: { context: '2 stages', cost: '-60 MB' },
      scene: withStates(
        scene(
          c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45, c4bs,
          note('n7', 480, 290, 'Compile in a builder stage; copy only the artifact into the slim final image.', { w: 240, title: 'Two stages' }),
        ),
        { bs: 'accent' },
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [16, 20] },
    },
    {
      id: 'cn4-8',
      beat: 'insight',
      label: 'The Dockerfile is a dependency graph',
      description:
        'Cache behavior is not magic, it is ordering: put the steps that change least first and the expensive ones above the change line, never below.',
      metrics: { context: 'ordering', cost: '12 s' },
      scene: withStates(
        scene(
          c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45, c4bs,
          note('n8', 480, 352, 'Ordering is the optimization: least-changing first, expensive above the change line.', { w: 255, state: 'accent', title: 'The insight' }),
        ),
        { s1: 'success', s2: 'success', s3: 'success', s4: 'success', s5: 'success', bs: 'success' },
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [1, 9] },
    },
    {
      id: 'cn4-9',
      beat: 'case',
      label: 'Invisible invalidators',
      description:
        'A moved base tag, a changed build arg, or one file whose mtime shifts can bust the chain silently. Pin digests and diff the build log when cache misses surprise you.',
      metrics: { context: 'cache', cost: 'surprise: 90 s' },
      scene: badge(
        withStates(
          scene(
            c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45, c4bs,
            note('n9', 480, 352, 'A moved base tag or changed build arg busts the chain silently. Diff the log.', { w: 250, state: 'error', title: 'Invalidators' }),
          ),
          { s1: 'error', 'e-b': 'error' },
        ),
        's1', 'tag moved',
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [2, 13] },
    },
    {
      id: 'cn4-10',
      beat: 'recap',
      label: 'Order is the optimizer',
      description:
        'Least-changing steps first, dependencies before code, artifacts copied between stages. The Dockerfile you write is the build time you get.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          c4bld, c4s1, c4s2, c4s3, c4s4, c4s5, c4eB, c4e12, c4e23, c4e34, c4e45, c4bs,
          note('r1', 480, 340, '1 · Deps before code', { w: 235, title: 'Recall' }),
          note('r2', 480, 385, '2 · Pin digests, diff the log', { w: 235, title: 'Recall' }),
        ),
        { bld: 'success', s1: 'success', s2: 'success', s3: 'success', s4: 'success', s5: 'success', bs: 'success' },
      ),
      codeRef: { file: 'Dockerfile.cache', highlightLines: [4, 16] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-images',
  title: 'Images & Layers',
  blurb: 'The image is a stack of shared diffs; the build cache is only as good as your ordering.',
  lessons: [layersLesson, cacheLesson],
};
