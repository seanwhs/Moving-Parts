/**
 * Chapter 3 — Remotes. How objects and refs move between clones — and the
 * journal that rescues them when a ref moves the wrong way.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const REMOTE_SH = `#!/usr/bin/env bash
# fetch moves objects + remote-tracking refs; push moves them back

git fetch origin
# remote: Enumerating objects: 5, done.
# objects land in .git/objects; YOUR branches do not move

git branch -vv
# * main a1b2c3d [origin/main: behind 2] fix typo
#        ^ your commit    ^ their position, read-only

git merge origin/main        # integrate their work (or rebase)

git push origin main
# To github.com:team/app.git
#    a1b2c3d..e4f5a6b  main -> main

# rejected? someone pushed first:
# ! [rejected] main -> main (non-fast-forward)
# fetch, integrate, push again. never --force on shared branches
`;

const REFLOG_SH = `#!/usr/bin/env bash
# every move of HEAD is journaled

git reset --hard HEAD~1       # oops: that commit had work
cat .git/refs/heads/main      # one commit behind

git reflog -3
# 8b7c6d5 HEAD@{0}: reset: moving to HEAD~1
# 4d5e6f0 HEAD@{1}: commit: add rate limiter
# a1b2c3d HEAD@{2}: commit: fix typo

git reset --hard HEAD@{1}
# HEAD is now at 4d5e6f0 add rate limiter

git branch rescue HEAD@{1}    # or park it on a named branch
`;

const REFLOG_TS = `// walk.ts — read the reflog from a script
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);

// newest first: HEAD@{0} is where HEAD points right now
const { stdout } = await run("git", ["reflog", "--date=iso"]);

const entries = stdout.trim().split("\n").map((line) => {
  const [hash, rest] = line.split(" ", 2); // "4d5e6f0 HEAD@{1}: ..."
  return { hash, rest: rest ?? "" };
});

// find the last real commit before the accident
const lastCommit = entries.find((e) => e.rest.includes("commit:"));
console.log("recover with: git reset --hard", lastCommit.hash);
// recover with: git reset --hard 4d5e6f0

// the same trick restores deleted branches:
// git branch rescue <hash>
`;

/* ── s-git-6: Push & fetch ──────────────────────────────────────────────── */

const rmLocal = node('db', 'local', 60, 200, 'your repo', { w: 150, sublabel: 'objects + refs' });
const rmRemote = node('db', 'remote', 600, 200, 'origin', { w: 150, sublabel: 'github.com/team/app' });
const rmColleague = node('user', 'colleague', 600, 60, 'colleague', { sublabel: 'another clone' });
const rmTRefs = node('list', 'trefs', 330, 80, 'origin/*', { w: 140, sublabel: 'remote-tracking refs' });
const rmECollab = edge('e-collab', 'colleague', 'remote', { label: 'their push', curve: -0.25 });
const rmEFetch = edge('e-fetch', 'remote', 'local', { label: 'fetch: objects + origin/*', dashed: true, curve: -0.25 });
const rmEPush = edge('e-push', 'local', 'remote', { label: 'push: objects + main', curve: 0.25 });

const remoteLesson: Lesson = {
  id: 's-git-6',
  title: 'Push & fetch',
  minutes: 5,
  summary:
    'Fetch copies remote objects and advances the read-only origin/* refs; push asks the remote to move its ref forward — and both commands only ever move objects and pointers, never your working tree.',
  code: [{ file: 'remote.sh', lang: 'bash', source: REMOTE_SH }],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git References (remote refs)', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-References' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Refs', cost: 'Objects moved' },
  steps: [
    {
      id: 'gr-1',
      beat: 'problem',
      label: 'Two repos, two disks',
      description:
        'Git is distributed: every clone holds every object it has ever fetched. Sharing work means moving objects and pointer files between two full repositories.',
      metrics: { context: '2 repos', cost: '0 objects moved' },
      scene: withStates(
        scene(badge(rmLocal, 'local', 'objects 42'), badge(rmRemote, 'remote', 'objects 100'), note('n0', 300, 320, 'Two complete stores. Neither knows the other exists until you say so.', { w: 215, state: 'accent', title: 'Two islands' })),
        { local: 'accent', remote: 'accent' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [2] },
    },
    {
      id: 'gr-2',
      beat: 'technique',
      label: 'A remote is just a URL',
      description:
        'git remote add origin <url> records an address and nothing more. Clone pre-fills it and copies the whole object store as a bonus.',
      metrics: { context: 'origin set', cost: '0 objects moved' },
      scene: withStates(
        scene(rmLocal, rmRemote, rmEFetch, rmEPush, note('n1', 300, 320, 'origin is a nickname for a URL stored in .git/config. That is the whole ceremony.', { w: 215, state: 'accent', title: 'Just a nickname' })),
        { local: 'active', remote: 'active' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [4, 5] },
    },
    {
      id: 'gr-3',
      beat: 'technique',
      label: 'Fetch downloads objects',
      description:
        'git fetch copies the commits and objects you are missing into your store. Your branches do not move; your working tree does not change.',
      metrics: { context: 'fetched', cost: '+3 objects' },
      scene: withStates(
        scene(rmRemote, rmEFetch, rmEPush, badge(rmLocal, 'local', 'objects 45'), token('t-fetch', 'objects', { on: 'e-fetch', t: 0.5 }, { state: 'accent' })),
        { 'e-fetch': 'active', local: 'active' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [4, 5, 6] },
    },
    {
      id: 'gr-4',
      beat: 'technique',
      label: 'Remote-tracking refs',
      description:
        'Fetch also updates origin/main: a read-only bookmark of where their main was at fetch time. It lives in your repo and only fetch writes it.',
      metrics: { context: 'behind 2', cost: '+3 objects' },
      scene: withStates(
        scene(rmRemote, rmEFetch, rmEPush, badge(rmLocal, 'local', 'objects 45'), badge(rmTRefs, 'trefs', 'behind 2'), token('t-bookmark', 'origin/main', { at: 'trefs' }, { state: 'accent' })),
        { trefs: 'accent', 'e-fetch': 'active' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [8, 9, 10] },
    },
    {
      id: 'gr-5',
      beat: 'technique',
      label: 'Integrate their work',
      description:
        'Merge or rebase origin/main into your main exactly as you would any other branch — it is just a ref pointing at their tip.',
      metrics: { context: 'integrated', cost: 'merged' },
      scene: withStates(
        scene(rmRemote, rmTRefs, rmEFetch, rmEPush, badge(rmLocal, 'local', 'objects 45'), note('n2', 300, 320, 'Nothing about a remote branch is special: origin/main is an ordinary ref you never commit to.', { w: 215, state: 'accent', title: 'Just a ref' })),
        { local: 'active', trefs: 'active' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [12] },
    },
    {
      id: 'gr-6',
      beat: 'technique',
      label: 'Push moves the remote ref',
      description:
        'Push uploads your missing objects and asks the remote to move main to your tip. The request must be a fast-forward: their ref may only advance.',
      metrics: { context: 'pushed', cost: '+3 objects' },
      scene: withStates(
        scene(rmEFetch, rmEPush, badge(rmLocal, 'local', 'objects 45'), badge(rmRemote, 'remote', 'main updated'), token('t-push', 'objects + ref', { on: 'e-push', t: 0.5 }, { state: 'accent' })),
        { 'e-push': 'active', remote: 'active' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [14, 15, 16] },
    },
    {
      id: 'gr-7',
      beat: 'insight',
      label: 'Objects and refs, nothing else',
      description:
        'Fetch and push move objects and ref files between stores. Your working directory changes only when you merge, rebase or checkout — remote commands themselves never touch it.',
      metrics: { context: 'pointers', cost: 'pointers only' },
      scene: withStates(
        scene(rmLocal, rmRemote, rmTRefs, rmEFetch, rmEPush, note('n3', 300, 320, 'That is why a fetch is always safe. It cannot surprise your editor.', { w: 215, state: 'accent', title: 'Safe by design' })),
        { local: 'accent', remote: 'accent', trefs: 'accent' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [4, 14] },
    },
    {
      id: 'gr-8',
      beat: 'case',
      label: 'Non-fast-forward rejected',
      description:
        'A colleague pushed first, so your main is not a descendant of theirs. The remote refuses with non-fast-forward — fetch, integrate, push again.',
      metrics: { context: 'rejected', cost: '0 objects' },
      scene: withStates(
        scene(rmLocal, rmColleague, rmEFetch, rmEPush, rmECollab, badge(rmRemote, 'remote', 'rejected'), token('t-no', 'rejected', { on: 'e-push', t: 0.5 }, { state: 'error' })),
        { 'e-push': 'error', remote: 'error', colleague: 'active' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [18, 19, 20] },
    },
    {
      id: 'gr-9',
      beat: 'case',
      label: 'Force push rewrites the remote',
      description:
        '--force replaces the remote ref even when it discards their commits. --force-with-lease at least verifies you had seen their latest before stealing it.',
      metrics: { context: 'forced', cost: 'history lost' },
      scene: withStates(
        scene(rmLocal, rmColleague, rmEFetch, rmEPush, rmECollab, badge(rmRemote, 'remote', 'rewritten'), token('t-force', '--force', { on: 'e-push', t: 0.5 }, { state: 'error' }), note('n4', 300, 320, 'Shared branches are contracts. Forcing is breaking them and apologizing later.', { w: 215, state: 'error', title: 'Nuclear option' })),
        { remote: 'error', 'e-push': 'error', colleague: 'error' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [20] },
    },
    {
      id: 'gr-10',
      beat: 'technique',
      label: 'Pull = fetch + merge',
      description:
        'git pull runs fetch then merges origin/main into your branch. Knowing which half failed is half the debugging when pulls go wrong.',
      metrics: { context: 'pulled', cost: 'fetched + merged' },
      scene: withStates(
        scene(rmLocal, rmRemote, rmTRefs, rmEFetch, rmEPush, token('t-both', 'fetch→merge', { at: 'local' }, { state: 'accent' })),
        { local: 'active', 'e-fetch': 'accent' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [4, 12] },
    },
    {
      id: 'gr-11',
      beat: 'recap',
      label: 'Synchronizing pointers',
      description:
        'Fetch: objects in, origin/* forward, your tree untouched. Push: objects out, their ref forward, fast-forward only. Integration is always a separate, visible step.',
      metrics: { context: 'synced', cost: '6 objects moved' },
      scene: withStates(
        scene(
          rmLocal,
          rmRemote,
          rmColleague,
          rmTRefs,
          rmEFetch,
          rmEPush,
          rmECollab,
          note('r1', 60, 320, 'fetch: read-only for your branches.', { w: 210, title: '1 · Fetch' }),
          note('r2', 300, 340, 'origin/* are read-only bookmarks.', { w: 215, title: '2 · Track' }),
          note('r3', 545, 320, 'push: fast-forward or rejected.', { w: 205, title: '3 · Push' }),
        ),
        { local: 'success', remote: 'success', trefs: 'success' },
      ),
      codeRef: { file: 'remote.sh', highlightLines: [4, 8, 14] },
    },
  ],
};

/* ── s-git-7: The reflog safety net ─────────────────────────────────────── */

const rfLog = node('list', 'log', 280, 60, '.git/logs/HEAD', { w: 175, sublabel: 'the trail' });
const rfC1 = node('circle', 'c1', 80, 300, 'c1', { w: 130, h: 60, sublabel: 'a1b2c3d "typo fix"' });
const rfC2 = node('circle', 'c2', 260, 300, 'c2', { w: 140, h: 60, sublabel: '4d5e6f0 "limiter"' });
const rfMain = node('pill', 'main', 230, 375, 'main', { w: 90 });
const rfERestore = edge('e-restore', 'log', 'main', { label: 'restore', dashed: true, curve: -0.3 });
const rfEMain = edge('e-main', 'main', 'c1', { label: 'points at', dashed: true });

const reflogLesson: Lesson = {
  id: 's-git-7',
  title: 'The reflog safety net',
  minutes: 5,
  summary:
    'Every move of HEAD is journaled in .git/logs/HEAD, so a reset --hard only hides commits — the reflog names them by HEAD@{n} until gc prunes unreachable objects about 90 days later.',
  code: [
    { file: 'reflog.sh', lang: 'bash', source: REFLOG_SH },
    { file: 'walk.ts', lang: 'ts', source: REFLOG_TS },
  ],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git References (the reflog)', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-References' },
    { title: 'Pro Git (2nd ed.) — Git Objects', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Reflog', cost: 'Lost commits' },
  steps: [
    {
      id: 'gy-1',
      beat: 'problem',
      label: 'Reset --hard the wrong line',
      description:
        'The last commit held a working rate limiter. Someone ran reset --hard HEAD~1 to "undo" a different mistake, and the limiter commit vanished from main.',
      metrics: { context: '1 lost?', cost: 'panicked' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' }), note('n0', 480, 300, 'The commit is not on any branch. Is it gone?', { w: 200, state: 'error', title: 'Nowhere' })),
        { c2: 'accent', main: 'active' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [4, 5] },
    },
    {
      id: 'gy-2',
      beat: 'technique',
      label: 'Every HEAD move is journaled',
      description:
        'Commits, resets, checkouts, pulls: each one appends a line to .git/logs/HEAD. The trail grows without anyone configuring it.',
      metrics: { context: 'journaled', cost: 'panicked' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, badge(rfLog, 'log', '3 entries')),
        { log: 'accent', main: 'active' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [7, 8, 9, 10] },
    },
    {
      id: 'gy-3',
      beat: 'technique',
      label: 'The reset moved the ref, not history',
      description:
        'reset --hard rewrote main to point one commit back. c2 was never deleted — it is an ordinary object, now merely unreferenced.',
      metrics: { context: '1 orphan', cost: 'unreachable' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, badge(rfLog, 'log', '4 entries'), token('t-head', 'HEAD', { at: 'main' }, { state: 'error' })),
        { main: 'error', c2: 'dim', c1: 'active' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [4, 8] },
    },
    {
      id: 'gy-4',
      beat: 'technique',
      label: 'Read the trail',
      description:
        'git reflog prints every position HEAD has held, newest first: HEAD@{0} is now, HEAD@{1} was the limiter commit.',
      metrics: { context: 'HEAD@{1}', cost: 'unreachable' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, badge(rfLog, 'log', '4 entries'), token('t-read', 'HEAD@{1}', { at: 'log' }, { state: 'accent' })),
        { log: 'active', c2: 'accent' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [7, 8, 9, 10] },
    },
    {
      id: 'gy-5',
      beat: 'technique',
      label: 'Restore from entry 1',
      description:
        'git reset --hard HEAD@{1} moves main back to the limiter commit. Nothing was ever lost — only hidden behind a moved ref.',
      metrics: { context: 'restored', cost: '0 lost' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfERestore, rfEMain, badge(rfLog, 'log', '5 entries'), token('t-fix', 'restore', { on: 'e-restore', t: 0.5 }, { state: 'success' }), token('t-head', 'HEAD', { at: 'main' }, { state: 'success' })),
        { main: 'success', c2: 'success', 'e-restore': 'active' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [12, 13] },
    },
    {
      id: 'gy-6',
      beat: 'technique',
      label: 'Deleted branches too',
      description:
        'git branch rescue HEAD@{3} — or any hash the trail mentions. Branch deletion only removes the ref file; the trail remembers the commits it named.',
      metrics: { context: 'rescued', cost: '0 lost' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, badge(rfLog, 'log', '5 entries'), note('n1', 480, 300, 'Any position in the trail can become a branch, a tag, or a reset target.', { w: 205, state: 'accent', title: 'Any entry' })),
        { log: 'accent', c2: 'success' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [15] },
    },
    {
      id: 'gy-7',
      beat: 'insight',
      label: 'Git almost never deletes',
      description:
        'Normal commands only add objects and move refs. Unreachable objects survive until gc expires them — about 90 days for reflog-referenced ones, by default.',
      metrics: { context: 'append-mostly', cost: '0 lost' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, badge(rfLog, 'log', '5 entries'), note('n2', 480, 300, 'Deletion is a background job on a timer, not a side effect of your commands.', { w: 205, state: 'accent', title: 'The design' })),
        { log: 'success', main: 'success' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [2] },
    },
    {
      id: 'gy-8',
      beat: 'case',
      label: 'gc --prune=now ends the story',
      description:
        'An aggressive gc deletes unreachable objects immediately. The reflog entries point at objects that no longer exist — after that, only backups remain.',
      metrics: { context: 'pruned', cost: 'truly gone' },
      scene: withStates(
        scene(rfC1, rfMain, rfLog, rfEMain, badge(rfC2, 'c2', 'pruned'), note('n3', 480, 300, 'Do not run gc --prune=now on a repo you are unsure about. The default timers exist for you.', { w: 205, state: 'error', title: 'Point of no return' })),
        { c2: 'error', log: 'error' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [8, 12] },
    },
    {
      id: 'gy-9',
      beat: 'case',
      label: 'Uncommitted work was never stored',
      description:
        'The reflog protects commits, not your editor buffer. Work that never became an object has no hash to rescue — stash or commit before risky operations.',
      metrics: { context: 'no object', cost: 'unrecoverable' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfLog, rfEMain, note('n4', 480, 300, 'The store only knows what you committed. git stash writes objects too — that is why it is safe.', { w: 205, state: 'error', title: 'The real limit' })),
        { main: 'error' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [4] },
    },
    {
      id: 'gy-10',
      beat: 'technique',
      label: 'One trail, many tools',
      description:
        'ORIG_HEAD, the rebase undo path, @{u} lookups: several git features read positions that the same journal recorded. walk.ts shows how to script the trail yourself.',
      metrics: { context: 'scripted', cost: '0 lost' },
      scene: withStates(
        scene(rfC1, rfC2, rfMain, rfEMain, badge(rfLog, 'log', '5 entries'), token('t-script', 'script', { at: 'log' }, { state: 'accent' })),
        { log: 'accent' },
      ),
      codeRef: { file: 'walk.ts', highlightLines: [9, 10, 11, 12] },
    },
    {
      id: 'gy-11',
      beat: 'recap',
      label: 'Nothing is ever truly lost',
      description:
        'HEAD\'s journal keeps every position for about 90 days; reset and rebase hide commits rather than deleting them. Read the trail, name the entry, restore the ref.',
      metrics: { context: 'safe', cost: '0 lost' },
      scene: withStates(
        scene(
          rfLog,
          rfC1,
          rfC2,
          rfMain,
          rfERestore,
          rfEMain,
          note('r1', 60, 150, 'Every HEAD move: one journal line.', { w: 205, title: '1 · Journal' }),
          note('r2', 60, 210, 'HEAD@{n} names any past position.', { w: 205, title: '2 · Address' }),
          note('r3', 480, 385, 'gc on a timer is the only real delete.', { w: 210, title: '3 · Expiry' }),
        ),
        { log: 'success', main: 'success', c2: 'success' },
      ),
      codeRef: { file: 'reflog.sh', highlightLines: [7, 12, 15] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-remotes',
  title: 'Remotes',
  blurb: 'Objects and refs moving between clones, and the journal that never forgets a position.',
  lessons: [remoteLesson, reflogLesson],
};
