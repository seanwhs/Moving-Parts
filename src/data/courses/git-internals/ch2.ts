/**
 * Chapter 2 — Branches. Refs are 41-byte files and HEAD is a pointer to one;
 * merging writes a graph node, rebasing writes a new straight line.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const BRANCH_SH = `#!/usr/bin/env bash
# a branch is a file containing one hash

cat .git/HEAD
# ref: refs/heads/main

cat .git/refs/heads/main
# 300a1b2c4d5e6f708192a3b4c5d6e7f8a9b0c1d2e3

git branch feature          # creates ONE 41-byte file
cat .git/refs/heads/feature
# 300a1b2c...               <- same commit, nothing copied

git switch feature          # HEAD now points at the new ref
cat .git/HEAD
# ref: refs/heads/feature

git commit -am "wip"
cat .git/refs/heads/feature # new hash
cat .git/refs/heads/main    # untouched: the branches diverged
`;

const MERGE_REBASE_SH = `#!/usr/bin/env bash
# integrate diverged history: merge writes a graph node,
# rebase writes a new straight line

git switch main && git merge feature
# Merge made by the 'ort' strategy.       (or: Fast-forward)

git log --oneline --graph -4
# *   7c8d9e0 merge branch 'feature'      <- two parents
# |\\
# | * 9c3d471 feature work
# * | d4e5f60 main-side fix
# |/

# instead, replay the same patches on top of main:
git switch feature && git rebase main
# Successfully rebased and updated refs/heads/feature.

git log --oneline -2
# f9e8d7c feature work        <- NEW hash, same patch
# a1b2c3d main-side fix

# undo before pushing: the old commits are still
# reachable through the reflog (next chapter)
`;

/* ── s-git-4: A branch is a pointer ─────────────────────────────────────── */

const br4C1 = node('circle', 'c1', 120, 200, 'c1', { w: 110, h: 60, sublabel: 'base' });
const br4C2 = node('circle', 'c2', 280, 200, 'c2', { w: 130, h: 60, sublabel: 'main tip' });
const br4C3 = node('circle', 'c3', 440, 200, 'c3', { w: 130, h: 60, sublabel: 'new commit' });
const br4C4 = node('circle', 'c4', 590, 90, 'c4', { w: 130, h: 60, sublabel: 'feature tip' });
const br4Main = node('pill', 'main', 240, 290, 'main', { w: 90 });
const br4Feature = node('pill', 'feature', 400, 345, 'feature', { w: 100 });
const br4E12 = edge('e-12', 'c2', 'c1', { label: 'parent' });
const br4E23 = edge('e-23', 'c3', 'c2', { label: 'parent' });
const br4E24 = edge('e-24', 'c4', 'c2', { label: 'parent', curve: -0.35 });

const branchLesson: Lesson = {
  id: 's-git-4',
  title: 'A branch is a pointer',
  minutes: 5,
  summary:
    'A branch is a 41-byte file containing one commit hash, HEAD points at the current ref, and committing just slides the ref file — nothing is ever copied.',
  code: [{ file: 'branch.sh', lang: 'bash', source: BRANCH_SH }],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git References', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-References' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Refs', cost: 'Files copied' },
  steps: [
    {
      id: 'gp-1',
      beat: 'problem',
      label: 'Sounds like copying folders',
      description:
        '"Switch to a branch" suggests duplicating the working tree. In folders-and-files terms that is heavy. Git does it in microseconds — why?',
      metrics: { context: '1 ref', cost: 'copied: 0' },
      scene: withStates(
        scene(br4C1, br4C2, br4E12, note('n0', 380, 300, 'The word "branch" promises a heavy operation. The implementation is a single line of text.', { w: 220, state: 'accent', title: 'The gap' })),
        { c2: 'accent' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [2, 4, 5] },
    },
    {
      id: 'gp-2',
      beat: 'technique',
      label: 'A branch is a tiny file',
      description:
        '.git/refs/heads/main contains exactly one commit hash and a newline. That file is the entire branch.',
      metrics: { context: '1 ref', cost: '41 bytes' },
      scene: withStates(
        scene(br4C1, br4C2, br4E12, badge(br4Main, 'main', '41 bytes')),
        { main: 'accent', c2: 'accent' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [7, 8] },
    },
    {
      id: 'gp-3',
      beat: 'technique',
      label: 'HEAD points at the ref',
      description:
        '.git/HEAD says ref: refs/heads/main — a pointer to a pointer. Resolving HEAD means: read HEAD, read the ref, land on a commit.',
      metrics: { context: 'HEAD → main', cost: '41 bytes' },
      scene: withStates(
        scene(br4C1, br4C2, br4E12, badge(br4Main, 'main', '41 bytes'), token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' })),
        { main: 'active', c2: 'active' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [4, 5] },
    },
    {
      id: 'gp-4',
      beat: 'technique',
      label: 'Commit: only the ref moves',
      description:
        'A commit on main writes one commit object, then rewrites the ref file to name it. Nothing else in the repository changed.',
      metrics: { context: '2 refs', cost: 'copied: 0' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4E12, br4E23, badge(br4Main, 'main', '41 bytes'), token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' })),
        { c3: 'accent', main: 'active', 'e-23': 'active' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [18, 19, 20] },
    },
    {
      id: 'gp-5',
      beat: 'technique',
      label: 'Branch = another tiny file',
      description:
        'git branch feature writes a second 41-byte file with the same hash. Two branches, one commit, zero copying.',
      metrics: { context: '2 refs', cost: '41 bytes' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4Feature, br4E12, br4E23, badge(br4Main, 'main', '41 bytes')),
        { feature: 'accent', main: 'dim' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [10, 11, 12] },
    },
    {
      id: 'gp-6',
      beat: 'technique',
      label: 'Switch = move HEAD',
      description:
        'git switch feature only rewrites HEAD. The working tree stays identical, because both refs name the same commit with the same tree.',
      metrics: { context: 'on feature', cost: 'copied: 0' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4Main, br4Feature, br4E12, br4E23, token('t-head', 'HEAD', { at: 'feature' }, { state: 'accent' })),
        { feature: 'active', main: 'dim' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [14, 15, 16] },
    },
    {
      id: 'gp-7',
      beat: 'technique',
      label: 'Commit on feature',
      description:
        'The feature commit gets written and the feature ref slides to it. Main does not move: the lines diverge from here.',
      metrics: { context: 'diverged', cost: 'copied: 0' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4C4, br4Main, br4Feature, br4E12, br4E23, br4E24, token('t-head', 'HEAD', { at: 'feature' }, { state: 'success' })),
        { c4: 'accent', feature: 'success', main: 'dim', 'e-24': 'active' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [18, 19, 20] },
    },
    {
      id: 'gp-8',
      beat: 'insight',
      label: 'Cheap because it is just files',
      description:
        'Branching costs 41 bytes. The expensive part is checkout — materializing a different tree into the working directory — and git skips it entirely when the trees match.',
      metrics: { context: 'diverged', cost: '41 bytes each' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4C4, br4Main, br4Feature, br4E12, br4E23, br4E24, note('n1', 380, 300, 'Refs are files; commits are objects; checkout is the only costly verb, and it only pays when trees differ.', { w: 225, state: 'accent', title: 'The asymmetry' })),
        { feature: 'accent', main: 'accent' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [2, 10] },
    },
    {
      id: 'gp-9',
      beat: 'case',
      label: 'Detached HEAD',
      description:
        'Check out a commit directly and HEAD names no ref. New commits here are orphaned the moment you switch away — the classic way work gets "lost".',
      metrics: { context: 'detached', cost: 'orphans ahead' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4Main, br4E12, br4E23, token('t-head', 'HEAD', { at: 'c1' }, { state: 'error' }), note('n2', 380, 300, 'git switch -c named-branch pins the trail to a ref before you commit on it.', { w: 220, state: 'error', title: 'No safety line' })),
        { main: 'dim', 'e-23': 'dim' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [4, 5, 14] },
    },
    {
      id: 'gp-10',
      beat: 'case',
      label: 'Deleting a branch',
      description:
        'git branch -d deletes the ref file — that is all. The commits stay reachable through HEAD\'s history or vanish from refs; the reflog remembers either way.',
      metrics: { context: '1 ref gone', cost: '41 bytes freed' },
      scene: withStates(
        scene(br4C1, br4C2, br4C3, br4C4, br4Main, br4E12, br4E23, br4E24, token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' }), note('n3', 380, 300, 'feature is gone as a name; c4 survives as an object until nothing reaches it.', { w: 220, state: 'accent', title: 'Name vs object' })),
        { c4: 'dim', main: 'active' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [10, 11] },
    },
    {
      id: 'gp-11',
      beat: 'recap',
      label: 'Refs all the way down',
      description:
        'Branches are ref files, HEAD is a pointer to a ref, commits slide refs forward. Weight is in the checkout, never in the branch.',
      metrics: { context: '2 refs', cost: 'copied: 0' },
      scene: withStates(
        scene(
          br4C1,
          br4C2,
          br4C3,
          br4C4,
          br4Main,
          br4Feature,
          br4E12,
          br4E23,
          br4E24,
          token('t-head', 'HEAD', { at: 'feature' }, { state: 'success' }),
          note('r1', 60, 90, 'Branch = 41-byte ref file.', { w: 190, title: '1 · Tiny' }),
          note('r2', 60, 150, 'HEAD = pointer to the ref.', { w: 190, title: '2 · Chain' }),
          note('r3', 380, 90, 'Commit = write object, move ref.', { w: 200, title: '3 · Slide' }),
        ),
        { main: 'success', feature: 'success', c4: 'success' },
      ),
      codeRef: { file: 'branch.sh', highlightLines: [4, 10, 19] },
    },
  ],
};

/* ── s-git-5: Merge vs rebase ───────────────────────────────────────────── */

const mvC0 = node('circle', 'c0', 90, 220, 'c0', { w: 120, h: 60, sublabel: 'shared base' });
const mvF1 = node('circle', 'f1', 230, 110, 'f1', { w: 140, h: 60, sublabel: '4d5e6f0 feature' });
const mvF2 = node('circle', 'f2', 370, 110, 'f2', { w: 140, h: 60, sublabel: '9c3d471 feature' });
const mvM1 = node('circle', 'm1', 370, 220, 'm1', { w: 140, h: 60, sublabel: 'd4e5f60 main fix' });
const mvMC = node('circle', 'mc', 510, 165, 'mc', { w: 140, h: 70, sublabel: '7c8d9e0 merge' });
const mvF1r = node('circle', 'f1r', 450, 320, "f1'", { w: 140, h: 60, sublabel: 'f9e8d7c NEW hash' });
const mvF2r = node('circle', 'f2r', 600, 320, "f2'", { w: 140, h: 60, sublabel: 'c7d8e9f NEW hash' });
const mvMain = node('pill', 'main', 330, 180, 'main', { w: 90 });
const mvFeature = node('pill', 'feature', 330, 60, 'feature', { w: 100 });
const mvEF1 = edge('e-f1', 'f1', 'c0', { label: 'parent' });
const mvEF2 = edge('e-f2', 'f2', 'f1', { label: 'parent' });
const mvEM1 = edge('e-m1', 'm1', 'c0', { label: 'parent' });
const mvEMC1 = edge('e-mc1', 'mc', 'm1', { label: 'parent 1' });
const mvEMC2 = edge('e-mc2', 'mc', 'f2', { label: 'parent 2', curve: 0.3 });
const mvEF1r = edge('e-f1r', 'f1r', 'm1', { label: 'parent' });
const mvEF2r = edge('e-f2r', 'f2r', 'f1r', { label: 'parent' });

const mergeRebaseLesson: Lesson = {
  id: 's-git-5',
  title: 'Merge vs rebase',
  minutes: 6,
  summary:
    'Merging writes one commit with two parents and preserves history as it happened; rebasing replays the same patches as brand-new commits with new hashes — pick by audience, and never rewrite what others have built on.',
  code: [{ file: 'merge-rebase.sh', lang: 'bash', source: MERGE_REBASE_SH }],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git References', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-References' },
    { title: 'Pro Git (2nd ed.) — Git Objects', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Graph', cost: 'New commits' },
  steps: [
    {
      id: 'gm-1',
      beat: 'problem',
      label: 'Diverged, both sides',
      description:
        'Feature grew two commits from the base; main grew one of its own. Both tips are real work and neither is a descendant of the other.',
      metrics: { context: 'diverged', cost: '2 lines' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' })),
        { main: 'active', feature: 'active', f1: 'accent', f2: 'accent', m1: 'accent' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [2, 3, 5] },
    },
    {
      id: 'gm-2',
      beat: 'technique',
      label: 'Three-way merge',
      description:
        'git merge combines the shared base with both tips. The result is a new commit — mc — whose tree holds the union of the work.',
      metrics: { context: 'merging', cost: '+1 commit' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvMC, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEMC1, mvEMC2, token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' })),
        { mc: 'accent', 'e-mc1': 'active', 'e-mc2': 'active', main: 'active' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [5, 6, 8, 9] },
    },
    {
      id: 'gm-3',
      beat: 'technique',
      label: 'Conflicts are human decisions',
      description:
        'If both sides changed the same lines, git writes conflict markers and stops. The merge commit records whatever resolution you commit — history keeps the debate.',
      metrics: { context: 'conflict', cost: '+1 commit' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvMC, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEMC1, mvEMC2, note('n0', 620, 90, 'Two parents means the merge commit can show exactly what each side brought. That is the audit trail.', { w: 130, state: 'accent', title: 'Why keep it' })),
        { mc: 'active', 'e-mc1': 'accent', 'e-mc2': 'accent' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [9, 10, 11, 12, 13] },
    },
    {
      id: 'gm-4',
      beat: 'technique',
      label: 'Fast-forward: no commit at all',
      description:
        'If main had not moved, its tip would be a direct ancestor of feature. Merging would then just slide the ref — no merge commit, no new object.',
      metrics: { context: 'ff', cost: '+0 commits' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvFeature, mvEF1, mvEF2, badge(mvMain, 'main', 'slide!'), token('t-ff', 'fast-forward', { at: 'main' }, { state: 'success' })),
        { main: 'success', feature: 'dim', m1: 'dim' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [6] },
    },
    {
      id: 'gm-5',
      beat: 'technique',
      label: 'Rebase: replay the patches',
      description:
        'git rebase main copies each feature commit onto the new base as a fresh commit. Same changes, brand-new hashes — f1 prime and f2 prime.',
      metrics: { context: 'rebasing', cost: '+2 commits' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvF1r, mvF2r, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEF1r, mvEF2r, token('t-replay', 'replay', { on: 'e-f1r', t: 0.5 }, { state: 'accent' })),
        { f1r: 'accent', f2r: 'accent', 'e-f1r': 'active', 'e-f2r': 'active' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [15, 16, 17] },
    },
    {
      id: 'gm-6',
      beat: 'technique',
      label: 'Old commits orphaned',
      description:
        'The ref slides to the replayed tip; the originals f1 and f2 lose every ref pointing at them. Same patches, different history — and the originals survive in the reflog.',
      metrics: { context: 'rewritten', cost: '2 orphans' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvF1r, mvF2r, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEF1r, mvEF2r, token('t-head', 'HEAD', { at: 'feature' }, { state: 'success' })),
        { f1: 'dim', f2: 'dim', feature: 'success', f2r: 'success' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [19, 20, 21] },
    },
    {
      id: 'gm-7',
      beat: 'insight',
      label: 'Merge preserves, rebase edits',
      description:
        'Merge records history as it actually happened; rebase manufactures a cleaner line that never existed. Private work wants the lie; shared history wants the truth.',
      metrics: { context: 'both paths', cost: 'either' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvMC, mvF1r, mvF2r, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEMC1, mvEMC2, mvEF1r, mvEF2r, note('n1', 40, 300, 'Same tree at the end, different stories in the store. Team policy should say which story ships.', { w: 200, state: 'accent', title: 'The choice' })),
        { mc: 'accent', f2r: 'accent' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [2, 3] },
    },
    {
      id: 'gm-8',
      beat: 'case',
      label: 'Never rebase pushed commits',
      description:
        'A colleague already built on the old hashes. After your rebase, their clones and yours contain different commits for the same work — every future push becomes a conflict.',
      metrics: { context: 'forced', cost: 'team pain' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvF1r, mvF2r, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEF1r, mvEF2r, note('n2', 40, 300, 'The golden rule: rebase what only you have, merge what everyone has.', { w: 200, state: 'error', title: 'Broken clones' })),
        { f1: 'error', f2: 'error', feature: 'error' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [23, 24] },
    },
    {
      id: 'gm-9',
      beat: 'case',
      label: 'Conflict storms',
      description:
        'The longer two lines diverge, the more three-way matching has to guess. Rebase long-lived branches often, keep pull requests small, and conflicts stay boring.',
      metrics: { context: 'diverged', cost: 'conflicts++' },
      scene: withStates(
        scene(mvC0, mvF1, mvF2, mvM1, mvMC, mvMain, mvFeature, mvEF1, mvEF2, mvEM1, mvEMC1, mvEMC2, note('n3', 40, 300, 'Age is the enemy of merges. Integrate daily and the machine does the work.', { w: 200, state: 'accent', title: 'Small is safe' })),
        { mc: 'accent', m1: 'accent', f2: 'accent' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [8, 9] },
    },
    {
      id: 'gm-10',
      beat: 'technique',
      label: 'Interactive rebase',
      description:
        'git rebase -i lists the commits about to be replayed: squash them, reorder them, rewrite messages. History editing is the feature — before anything is shared.',
      metrics: { context: 'editing', cost: 'N rewritten' },
      scene: withStates(
        scene(mvC0, mvM1, mvF1r, mvF2r, mvMain, mvFeature, mvEM1, mvEF1r, mvEF2r, note('n4', 40, 300, 'A tidy local line before sharing is courtesy, not deception — as long as nobody built on it.', { w: 200, state: 'accent', title: 'Craft' })),
        { f1r: 'accent', f2r: 'accent', feature: 'active' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [15, 16] },
    },
    {
      id: 'gm-11',
      beat: 'recap',
      label: 'Two shapes of history',
      description:
        'Merge: one commit, two parents, truth preserved. Rebase: same patches, new hashes, line straightened. Both end at the same tree; only the graph differs.',
      metrics: { context: 'decided', cost: 'path chosen' },
      scene: withStates(
        scene(
          mvC0,
          mvF1,
          mvF2,
          mvM1,
          mvMC,
          mvF1r,
          mvF2r,
          mvMain,
          mvFeature,
          mvEF1,
          mvEF2,
          mvEM1,
          mvEMC1,
          mvEMC2,
          mvEF1r,
          mvEF2r,
          note('r1', 40, 40, 'Merge: truth with a graph node.', { w: 190, title: '1 · Merge' }),
          note('r2', 40, 95, 'Rebase: patches, new hashes.', { w: 190, title: '2 · Rebase' }),
          note('r3', 520, 90, 'Shared history is never rewritten.', { w: 205, title: '3 · The rule' }),
        ),
        { mc: 'success', f2r: 'success', main: 'success' },
      ),
      codeRef: { file: 'merge-rebase.sh', highlightLines: [5, 16, 23] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-branches',
  title: 'Branches',
  blurb: 'Refs as 41-byte files, and the two ways to integrate diverged lines.',
  lessons: [branchLesson, mergeRebaseLesson],
};
