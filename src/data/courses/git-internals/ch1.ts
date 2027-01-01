/**
 * Chapter 1 — Objects. The content-addressed store: blobs, the trees that
 * name them, the commits that snapshot them, and the graph they form.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const BLOB_SH = `#!/usr/bin/env bash
# a blob is hash(content) — nothing else

echo "hello world" > hello.txt
git hash-object hello.txt
# 3b18e512dba79e4c8300dd08aea1d5d2dad4d5b6

# store it in the object database (.git/objects)
git hash-object -w hello.txt
find .git/objects -type f
# .git/objects/3b/18e512dba79e4c8300dd08aea1d5d2dad4d5b6

# what is actually inside? zlib-compressed bytes:
git cat-file -t 3b18e512   # type:    blob
git cat-file -s 3b18e512   # size:    12
git cat-file -p 3b18e512   # content: hello world

# identical content is stored ONCE:
cp hello.txt copy.txt
git hash-object -w copy.txt
# 3b18e512dba79e4c8300dd08aea1d5d2dad4d5b6   <- same hash, no new object
`;

const TREE_COMMIT_SH = `#!/usr/bin/env bash
# blobs have no names; trees do

git add hello.txt                 # writes the blob
git write-tree                    # tree = list of (mode, type, hash, name)
# d8f2c1d98f04b7a0e5a1c2d3e4f5a6b7c8d9e0f1   (tree object)

git commit-tree d8f2c1d9 -m "first"
# 1a2b3c4d5e6f708192a3b4c5d6e7f8a9b0c1d2e3   (commit, no parents)

# the commit holds a tree hash, author, and message:
git cat-file -p HEAD
# tree d8f2c1d98f04b7a0e5a1c2d3e4f5a6b7c8d9e0f1
# author Ada <ada@example.com> 1767225600 +0100
#
# first

# change one file -> new blob, NEW tree, new commit:
echo "hello git" >> hello.txt
git add hello.txt && git write-tree
# 9c7e2fa10c6c8b2b3a1b2c3d4e5f60718293a4b5   (untouched files keep their blobs)

git commit-tree 9c7e2fa1 -p 1a2b3c4d -m "second"
# 4d5e6f708192a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7   (the parent hash is stored inside)
`;

const DAG_SH = `#!/usr/bin/env bash
# history is a graph; --graph draws it

git log --oneline --graph --all
# *   5f1e2ab merge branch 'feature'
# |\\
# | * 9c3d471 add dark mode        <- feature tip
# | * 1a2b3c4 start feature
# * | d4e5f60 fix landing typo     <- main moved meanwhile
# |/
# * 0a1b2c3 first commit          <- the fork point

# merge commit 5f1e2ab has TWO parents:
git cat-file -p 5f1e2ab | grep parent
# parent d4e5f608192a3b4c5d6e7f8a9b0c1d2e3f4a5b6c
# parent 9c3d4710a1b2c3d4e5f60718293a4b5c6d7e8f90

# who can reach the fork point? both branches.
git branch --contains 0a1b2c3
#   feature
#   main
`;

/* ── s-git-1: The blob ──────────────────────────────────────────────────── */

const bFile = node('doc', 'file', 40, 60, 'hello.txt', { sublabel: '"hello world"' });
const bHash = node('pill', 'hash', 240, 60, 'SHA-1', { w: 100, sublabel: 'hash(content)' });
const bStore = node('db', 'store', 460, 60, 'objects', { w: 140, sublabel: '.git/objects' });
const bCopy = node('doc', 'copy', 40, 190, 'copy.txt', { sublabel: 'identical bytes' });
const bNew = node('doc', 'new', 40, 320, 'greet.txt', { sublabel: '"hello git"' });
const bEFH = edge('e-fh', 'file', 'hash', { label: 'bytes' });
const bEHS = edge('e-hs', 'hash', 'store', { label: 'blob 3b18e5' });
const bECS = edge('e-cs', 'copy', 'store', { label: 'blob 3b18e5', curve: 0.25 });
const bENS = edge('e-ns', 'new', 'store', { label: 'blob 6e0f7f', curve: -0.25 });

const blobLesson: Lesson = {
  id: 's-git-1',
  title: 'The blob',
  minutes: 5,
  summary:
    'A git blob is nothing but SHA-1 of file content: same bytes give the same hash, so identical files are stored once, changed files become new objects, and the hash doubles as a checksum.',
  code: [{ file: 'blob.sh', lang: 'bash', source: BLOB_SH }],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git Objects', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Objects', cost: 'Store bytes' },
  steps: [
    {
      id: 'gb-1',
      beat: 'problem',
      label: 'Versioning without copying',
      description:
        'A version control system must store every version of every file. Copying the whole project on every save would be madness — git needs a smarter unit.',
      metrics: { context: '0 objects', cost: '0 kB' },
      scene: withStates(
        scene(bFile, badge(bStore, 'store', '0'), note('n0', 190, 330, 'One file, many future versions. What is the smallest thing worth storing?', { w: 220, state: 'accent', title: 'The unit' })),
        { file: 'accent' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [2, 4, 5] },
    },
    {
      id: 'gb-2',
      beat: 'technique',
      label: 'Hash the bytes',
      description:
        'Git digests the file content with SHA-1. The digest is not metadata about the blob — it is the blob\'s actual name.',
      metrics: { context: 'hashing', cost: '0 kB' },
      scene: withStates(
        scene(bFile, bHash, bEFH, token('t-bytes', 'bytes', { on: 'e-fh', t: 0.5 }, { state: 'accent' })),
        { hash: 'accent', file: 'active' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [5, 6] },
    },
    {
      id: 'gb-3',
      beat: 'technique',
      label: 'Store it once, by hash',
      description:
        'The blob is zlib-compressed and filed under .git/objects/3b/18e5…, keyed by its own digest. The store now holds one object.',
      metrics: { context: '1 object', cost: '12 bytes' },
      scene: withStates(
        scene(bFile, bHash, bEFH, bEHS, badge(bStore, 'store', '1 object'), token('t-blob', 'blob', { on: 'e-hs', t: 0.5 }, { state: 'accent' })),
        { hash: 'active', store: 'accent', 'e-hs': 'active' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [8, 9, 10, 11] },
    },
    {
      id: 'gb-4',
      beat: 'technique',
      label: 'Same bytes, same hash',
      description:
        'copy.txt has identical content, so it hashes to the identical digest. Git writes nothing new — dedupe is not a feature, it is the addressing scheme.',
      metrics: { context: '1 object', cost: '+0 bytes' },
      scene: withStates(
        scene(bFile, bHash, bCopy, bEFH, bEHS, bECS, badge(bStore, 'store', '1 object'), token('t-blob2', 'blob', { on: 'e-cs', t: 0.5 }, { state: 'success' })),
        { copy: 'accent', store: 'success' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [18, 19, 20, 21] },
    },
    {
      id: 'gb-5',
      beat: 'technique',
      label: 'Edit: new blob, old kept',
      description:
        'Change one byte and the hash changes completely: greet.txt becomes a different object. The old blob stays — history will need it.',
      metrics: { context: '2 objects', cost: '+12 bytes' },
      scene: withStates(
        scene(bFile, bCopy, bNew, bECS, bENS, badge(bStore, 'store', '2 objects'), token('t-blob3', 'new blob', { on: 'e-ns', t: 0.5 }, { state: 'accent' })),
        { new: 'accent', store: 'active', copy: 'dim', file: 'dim' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [13, 16] },
    },
    {
      id: 'gb-6',
      beat: 'technique',
      label: 'Blobs are nameless',
      description:
        'Nothing inside a blob says hello.txt. Filenames, permissions and directories live in a different object type — the tree, next lesson.',
      metrics: { context: '2 objects', cost: '24 bytes' },
      scene: withStates(
        scene(bStore, bNew, bENS, note('n1', 190, 330, 'A blob is pure content. Ask it for a filename and it has nothing to say.', { w: 220, state: 'accent', title: 'Nameless' })),
        { store: 'accent', new: 'dim' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [14, 15, 16] },
    },
    {
      id: 'gb-7',
      beat: 'technique',
      label: 'Verify by digest',
      description:
        'Because the hash is computed from content, reading an object back lets git re-hash and compare. Bit corruption becomes detectable for free.',
      metrics: { context: '2 objects', cost: '24 bytes' },
      scene: withStates(
        scene(bFile, bHash, bEFH, bEHS, badge(bStore, 'store', '2 objects'), token('t-verify', 'checksum', { on: 'e-hs', t: 0.6 }, { state: 'success' })),
        { hash: 'success', store: 'success' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [13, 14, 15, 16] },
    },
    {
      id: 'gb-8',
      beat: 'insight',
      label: 'Content-addressed storage',
      description:
        'One rule — name objects by their hash — buys three things at once: integrity (the hash is a checksum), dedupe (same bytes, one object), and immutability (a name can never change its meaning).',
      metrics: { context: '2 objects', cost: '24 bytes' },
      scene: withStates(
        scene(bFile, bHash, bStore, bCopy, bNew, bEFH, bEHS, bECS, bENS, note('n2', 190, 330, 'The trick: the address is derived from the data. Nothing else in the system enforces honesty.', { w: 225, state: 'accent', title: 'One rule, three wins' })),
        { store: 'accent', hash: 'accent' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [5, 20, 21] },
    },
    {
      id: 'gb-9',
      beat: 'case',
      label: 'Big binaries do not dedupe',
      description:
        'Every edited video or build artifact is a brand-new multi-megabyte blob. Packfiles and delta compression soften it; git-lfs moves such assets out of the store entirely.',
      metrics: { context: 'bloated', cost: '40 MB' },
      scene: withStates(
        scene(bFile, bNew, bENS, badge(bStore, 'store', '40 MB'), note('n3', 190, 330, 'Dedupe only helps when bytes match. Binary formats change most of their bytes on most edits.', { w: 220, state: 'error', title: 'The exception' })),
        { store: 'error', new: 'error' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [13, 16] },
    },
    {
      id: 'gb-10',
      beat: 'case',
      label: 'SHA-1 is nearly retired',
      description:
        'A practical SHA-1 collision was demonstrated in 2017. Git is transitioning repositories to SHA-256 — the machinery of this lesson survives unchanged; only the digest grows.',
      metrics: { context: '2 objects', cost: '24 bytes' },
      scene: withStates(
        scene(bHash, bStore, bEHS, note('n4', 190, 330, 'Content-addressing does not care which hash it uses. Swapping the function is a format migration, not a redesign.', { w: 225, state: 'accent', title: 'Future-proof' })),
        { hash: 'accent', store: 'dim' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [5, 6] },
    },
    {
      id: 'gb-11',
      beat: 'recap',
      label: 'The blob in one breath',
      description:
        'Hash the content, file it under the hash, never store the same bytes twice. Everything else in git is built on this one object.',
      metrics: { context: '2 objects', cost: '24 bytes' },
      scene: withStates(
        scene(
          bFile,
          bHash,
          bStore,
          bCopy,
          bNew,
          bEFH,
          bEHS,
          bECS,
          bENS,
          note('r1', 60, 150, 'Blob = hash(content), zlib on disk.', { w: 205, title: '1 · Addressing' }),
          note('r2', 300, 160, 'Same bytes → same hash → stored once.', { w: 215, title: '2 · Dedupe' }),
          note('r3', 300, 340, 'The hash doubles as a checksum.', { w: 210, title: '3 · Integrity' }),
        ),
        { store: 'success', hash: 'success' },
      ),
      codeRef: { file: 'blob.sh', highlightLines: [5, 9, 21] },
    },
  ],
};

/* ── s-git-2: Trees & commits ───────────────────────────────────────────── */

const t2Store = node('db', 'store', 150, 320, 'objects', { w: 150, sublabel: '.git/objects' });
const t2Tree = node('list', 'tree', 130, 60, 'tree', { w: 180, sublabel: 'names → blob ids' });
const t2Blob = node('pill', 'blob', 150, 175, 'blob 3b18e5', { w: 130, sublabel: '"hello world"' });
const t2C1 = node('circle', 'c1', 460, 60, 'commit', { w: 130, h: 70, sublabel: '1a2b3c4 "first"' });
const t2C2 = node('circle', 'c2', 610, 170, 'commit', { w: 120, h: 70, sublabel: '4d5e6f0 "second"' });
const t2Tree2 = node('list', 'tree2', 390, 260, 'tree v2', { w: 150, sublabel: 'one entry changed' });
const t2ETB = edge('e-tb', 'tree', 'blob', { label: 'hello.txt → 3b18e5' });
const t2ETC = edge('e-tc', 'tree', 'c1', { label: 'snapshot' });
const t2ET2C = edge('e-t2c', 'tree2', 'c2', { label: 'snapshot' });
const t2EPar = edge('e-par', 'c2', 'c1', { label: 'parent', curve: -0.3 });
const t2EWt = edge('e-wt', 'tree', 'store', { label: 'write', dashed: true });
const t2EWt2 = edge('e-wt2', 'tree2', 'store', { label: 'write', dashed: true });

const treeCommitLesson: Lesson = {
  id: 's-git-2',
  title: 'Trees & commits',
  minutes: 6,
  summary:
    'A tree maps names to blob hashes, a commit wraps a tree with author and message and points at its parent — commits are whole snapshots, and diffs are computed on demand.',
  code: [{ file: 'tree-commit.sh', lang: 'bash', source: TREE_COMMIT_SH }],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git Objects', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Snapshot', cost: 'New objects' },
  steps: [
    {
      id: 'gt-1',
      beat: 'problem',
      label: 'Content without a name',
      description:
        'The store holds a nameless blob from last lesson. A usable snapshot needs to say which name maps to which content — and who made it, and when.',
      metrics: { context: '1 object', cost: '—' },
      scene: withStates(
        scene(t2Blob, badge(t2Store, 'store', '1 object'), note('n0', 300, 200, 'A blob cannot introduce itself. Something has to hold the names.', { w: 215, state: 'accent', title: 'Missing pieces' })),
        { blob: 'accent', store: 'accent' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [2] },
    },
    {
      id: 'gt-2',
      beat: 'technique',
      label: 'Tree: names to hashes',
      description:
        'A tree is one entry per directory member: mode, type, hash, name. hello.txt points at blob 3b18e5; directories point at subtrees.',
      metrics: { context: 'naming', cost: '—' },
      scene: withStates(
        scene(t2Store, t2Blob, t2Tree, t2ETB, note('n1', 480, 300, 'One entry per name: (mode, type, hash, name). That list IS a directory.', { w: 215, state: 'accent', title: 'The tree' })),
        { tree: 'accent', 'e-tb': 'active' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [4, 5, 6] },
    },
    {
      id: 'gt-3',
      beat: 'technique',
      label: 'Trees are objects too',
      description:
        'The tree is hashed and stored like everything else — two objects now. Same tree content anywhere in the repo means the same tree object.',
      metrics: { context: '2 objects', cost: '+tree' },
      scene: withStates(
        scene(t2Blob, t2Tree, t2ETB, t2EWt, badge(t2Store, 'store', '2 objects'), token('t-tree', 'tree d8f2c1', { on: 'e-wt', t: 0.5 }, { state: 'accent' })),
        { tree: 'active', store: 'accent', 'e-wt': 'active' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [5, 6] },
    },
    {
      id: 'gt-4',
      beat: 'technique',
      label: 'Commit wraps a tree',
      description:
        'A commit object records the tree hash, author, committer, timestamp and message. Three objects now: blob, tree, commit.',
      metrics: { context: '3 objects', cost: '+commit' },
      scene: withStates(
        scene(t2Blob, t2Tree, t2C1, t2ETB, t2ETC, t2EWt, badge(t2Store, 'store', '3 objects'), token('t-snap', 'snapshot', { on: 'e-tc', t: 0.5 }, { state: 'accent' })),
        { c1: 'accent', 'e-tc': 'active', tree: 'success' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [8, 9, 11, 12, 13] },
    },
    {
      id: 'gt-5',
      beat: 'technique',
      label: 'Edit: new blob, NEW tree',
      description:
        'Change one file: a new blob appears, and the whole tree object is rewritten — untouched entries share their blobs, but trees copy.',
      metrics: { context: '6 objects', cost: '+3 objects' },
      scene: withStates(
        scene(t2Blob, t2Tree, t2C1, t2Tree2, t2ETB, t2ETC, t2EWt, t2EWt2, badge(t2Store, 'store', '6 objects'), token('t-tree2', 'tree v2', { on: 'e-wt2', t: 0.5 }, { state: 'accent' })),
        { tree2: 'accent', 'e-wt2': 'active', tree: 'dim', c1: 'dim' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [18, 19, 20, 21] },
    },
    {
      id: 'gt-6',
      beat: 'technique',
      label: 'The parent pointer',
      description:
        'The second commit stores the first commit\'s hash as its parent. History is now a chain that points backward — by hash, not by position.',
      metrics: { context: 'history', cost: '+commit' },
      scene: withStates(
        scene(t2Blob, t2Tree, t2C1, t2C2, t2Tree2, t2ETB, t2ETC, t2ET2C, t2EPar, t2EWt, t2EWt2, badge(t2Store, 'store', '6 objects')),
        { c2: 'accent', 'e-par': 'active', 'e-t2c': 'active' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [23, 24] },
    },
    {
      id: 'gt-7',
      beat: 'insight',
      label: 'Snapshots, not diffs',
      description:
        'Every commit names a complete tree of the whole project. Git computes diffs between snapshots on demand — storage holds states, not changes.',
      metrics: { context: '6 objects', cost: '+3 objects' },
      scene: withStates(
        scene(t2Blob, t2Tree, t2C1, t2C2, t2Tree2, t2ETB, t2ETC, t2ET2C, t2EPar, badge(t2Store, 'store', '6 objects'), note('n2', 130, 180, 'A commit is a photograph of the whole tree. The darkroom comparison comes later.', { w: 215, state: 'accent', title: 'The reframe' })),
        { c1: 'accent', c2: 'accent', tree2: 'accent' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [11, 12, 13] },
    },
    {
      id: 'gt-8',
      beat: 'technique',
      label: 'Read it back',
      description:
        'git cat-file -p HEAD unpacks the commit: tree hash, author line, blank line, message. Object storage is opaque only until you ask.',
      metrics: { context: '6 objects', cost: '+3 objects' },
      scene: withStates(
        scene(t2Tree, t2C1, t2ETC, t2EWt, badge(t2Store, 'store', '6 objects'), note('n3', 130, 180, 'Every object type is inspectable: cat-file -t for type, -p for contents.', { w: 215, state: 'accent', title: 'X-ray' })),
        { c1: 'active', store: 'active' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [11, 12, 13, 14, 15, 16] },
    },
    {
      id: 'gt-9',
      beat: 'case',
      label: 'Amend rewrites the commit',
      description:
        'git commit --amend does not edit the commit; it builds a new one with a new hash and moves the branch. The old commit survives, orphaned, until gc.',
      metrics: { context: 'rewritten', cost: '+1 orphan' },
      scene: withStates(
        scene(t2Tree, t2C1, t2C2, t2Tree2, t2ET2C, t2EPar, t2EWt2, badge(t2Store, 'store', '6 objects'), note('n4', 130, 180, 'Nothing in git edits an object. Rewriting always means new objects plus moved refs.', { w: 215, state: 'error', title: 'Immutability' })),
        { c2: 'error', tree2: 'dim' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [23, 24] },
    },
    {
      id: 'gt-10',
      beat: 'case',
      label: 'Trees copy, blobs dedupe',
      description:
        'A repo with deep directories rewrites every touched tree on every commit. Fan-out costs add up — but blob dedupe keeps the bulk of the data shared.',
      metrics: { context: '6 objects', cost: 'tree fan-out' },
      scene: withStates(
        scene(t2Tree, t2Tree2, t2C1, t2C2, t2EWt, t2EWt2, badge(t2Store, 'store', '6 objects'), note('n5', 130, 180, 'Cheap where content repeats (blobs), costlier where names change (trees).', { w: 215, state: 'accent', title: 'The asymmetry' })),
        { tree: 'accent', tree2: 'accent' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [20, 21, 23, 24] },
    },
    {
      id: 'gt-11',
      beat: 'recap',
      label: 'Three objects, one snapshot',
      description:
        'Blobs hold content, trees hold names, commits hold snapshots and parents. git add and git commit are just calls into this object database.',
      metrics: { context: '6 objects', cost: '+3 objects' },
      scene: withStates(
        scene(
          t2Store,
          t2Blob,
          t2Tree,
          t2C1,
          t2C2,
          t2Tree2,
          t2ETB,
          t2ETC,
          t2ET2C,
          t2EPar,
          note('r1', 130, 150, 'Blob: content, no name.', { w: 185, title: '1 · Blob' }),
          note('r2', 330, 165, 'Tree: names → hashes.', { w: 185, title: '2 · Tree' }),
          note('r3', 400, 385, 'Commit: tree + parent + message.', { w: 205, title: '3 · Commit' }),
        ),
        { blob: 'success', tree: 'success', c1: 'success', c2: 'success', store: 'success' },
      ),
      codeRef: { file: 'tree-commit.sh', highlightLines: [4, 5, 8, 23] },
    },
  ],
};

/* ── s-git-3: The DAG ───────────────────────────────────────────────────── */

const dgC1 = node('circle', 'c1', 90, 340, 'c1', { w: 120, h: 60, sublabel: '0a1b2c3 "first"' });
const dgC2 = node('circle', 'c2', 210, 250, 'c2', { w: 130, h: 60, sublabel: 'd4e5f60 "typo fix"' });
const dgC3 = node('circle', 'c3', 210, 140, 'c3', { w: 130, h: 60, sublabel: '1a2b3c4 "start f"' });
const dgC4 = node('circle', 'c4', 370, 70, 'c4', { w: 140, h: 60, sublabel: '9c3d471 "dark mode"' });
const dgM = node('circle', 'm', 430, 230, 'merge', { w: 130, h: 70, sublabel: '5f1e2ab' });
const dgOrphan = node('circle', 'orphan', 600, 70, 'orphan', { w: 150, h: 60, sublabel: 'no ref points here' });
const dgMain = node('pill', 'main', 150, 300, 'main', { w: 80 });
const dgFeature = node('pill', 'feature', 265, 95, 'feature', { w: 100 });
const dgE12 = edge('e-12', 'c2', 'c1', { label: 'parent' });
const dgE13 = edge('e-13', 'c3', 'c1', { label: 'parent' });
const dgE34 = edge('e-34', 'c4', 'c3', { label: 'parent' });
const dgE2M = edge('e-2m', 'm', 'c2', { label: 'parent 1' });
const dgE4M = edge('e-4m', 'm', 'c4', { label: 'parent 2', curve: 0.3 });
const dgEOrphan = edge('e-orphan', 'orphan', 'c2', { label: 'parent', dashed: true, curve: 0.35 });

const dagLesson: Lesson = {
  id: 's-git-3',
  title: 'The DAG',
  minutes: 6,
  summary:
    'Commits pointing backward at parents make history a directed acyclic graph: lines fork, merge commits carry two parents, and reachability from a ref decides what exists.',
  code: [{ file: 'dag.sh', lang: 'bash', source: DAG_SH }],
  sources: [
    { title: 'Pro Git (2nd ed.) — Git Objects', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects' },
    { title: 'Pro Git (2nd ed.) — Git References', url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-References' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Parents', cost: 'Reachable' },
  steps: [
    {
      id: 'gd-1',
      beat: 'problem',
      label: 'Two developers, one base',
      description:
        'Two people clone the same repo and both commit. A single chain cannot hold both stories — history needs a shape that can fork.',
      metrics: { context: '1 commit', cost: 'reachable: 1' },
      scene: withStates(
        scene(dgC1, note('n0', 300, 300, 'One base commit, two diverging stories ahead of it. The graph starts here.', { w: 220, state: 'accent', title: 'The fork point' })),
        { c1: 'accent' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [2, 11] },
    },
    {
      id: 'gd-2',
      beat: 'technique',
      label: 'Commits point backward',
      description:
        'Main makes the typo fix: c2 stores c1\'s hash. Arrows in git go back in time — a commit knows its parents, never its children.',
      metrics: { context: '1 parent', cost: 'reachable: 2' },
      scene: withStates(
        scene(dgC1, dgC2, dgMain, dgE12, token('t-head', 'HEAD', { at: 'main' }, { state: 'accent' })),
        { c2: 'accent', 'e-12': 'active', main: 'accent' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [9, 11] },
    },
    {
      id: 'gd-3',
      beat: 'technique',
      label: 'A second line forks off',
      description:
        'Feature starts from the same base: c3 also claims c1 as parent. Two commits, one parent — the graph is no longer a line.',
      metrics: { context: '2 lines', cost: 'reachable: 3' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgMain, dgFeature, dgE12, dgE13, token('t-head', 'HEAD', { at: 'feature' }, { state: 'accent' })),
        { c3: 'accent', 'e-13': 'active', feature: 'accent', main: 'dim' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [7, 8, 11] },
    },
    {
      id: 'gd-4',
      beat: 'technique',
      label: 'Lines grow in parallel',
      description:
        'Feature continues with dark mode: c4 on c3. Meanwhile main sits still. Both tips remain reachable through their own refs.',
      metrics: { context: '2 lines', cost: 'reachable: 4' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgMain, dgFeature, dgE12, dgE13, dgE34, token('t-head', 'HEAD', { at: 'feature' }, { state: 'accent' })),
        { c4: 'accent', 'e-34': 'active', feature: 'active' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [7, 8] },
    },
    {
      id: 'gd-5',
      beat: 'technique',
      label: 'Merge: two parents, one commit',
      description:
        'The merge commit 5f1e2ab stores both parent hashes. The fork and both lines remain in history — nothing was erased.',
      metrics: { context: 'merge', cost: 'reachable: 5' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgM, dgMain, dgFeature, dgE12, dgE13, dgE34, dgE2M, dgE4M, token('t-head', 'HEAD', { at: 'main' }, { state: 'success' })),
        { m: 'accent', 'e-2m': 'active', 'e-4m': 'active', main: 'accent' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [4, 5, 6, 13, 14, 15, 16] },
    },
    {
      id: 'gd-6',
      beat: 'technique',
      label: 'Acyclic by construction',
      description:
        'A commit cannot point at itself or forward: children do not exist when the parent is hashed. Cycles are impossible, so every walk terminates.',
      metrics: { context: 'DAG', cost: 'reachable: 5' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgM, dgMain, dgFeature, dgE12, dgE13, dgE34, dgE2M, dgE4M, note('n1', 548, 280, 'Hashes chain: a parent\'s content is fixed before a child can reference it. Loops cannot form.', { w: 200, state: 'accent', title: 'No cycles' })),
        { m: 'accent', 'e-2m': 'accent', 'e-4m': 'accent' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [2] },
    },
    {
      id: 'gd-7',
      beat: 'insight',
      label: 'Every command is a graph walk',
      description:
        'git log, branch --contains, cherry-pick, revert: all of them are reachability queries starting from refs. Reading the graph is the skill.',
      metrics: { context: 'DAG', cost: 'reachable: 5' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgM, dgMain, dgFeature, dgE12, dgE13, dgE34, dgE2M, dgE4M, note('n2', 548, 280, 'log --graph prints this exact picture. Learn to read it and git stops being magic.', { w: 200, state: 'accent', title: 'Read the graph' })),
        { main: 'accent', feature: 'accent', m: 'accent' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [4, 5, 6, 7, 8, 9, 10, 11] },
    },
    {
      id: 'gd-8',
      beat: 'technique',
      label: 'Reachability decides existence',
      description:
        'A commit "is on main" if a walk from the main ref reaches it. git gc keeps reachable objects and eventually prunes the rest.',
      metrics: { context: '5 reachable', cost: 'gc pending' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgM, dgMain, dgE12, dgE13, dgE34, dgE2M, dgE4M, token('t-walk', 'walk', { on: 'e-2m', t: 0.5 }, { state: 'accent' })),
        { main: 'active', 'e-2m': 'accent', 'e-12': 'accent', c1: 'success' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [18, 19, 20, 21] },
    },
    {
      id: 'gd-9',
      beat: 'case',
      label: 'Orphaned by a reset',
      description:
        'A hard reset moved main back; nothing references the dropped commit anymore. It survives in the store until gc — and the reflog (final lesson) is the trail back to it.',
      metrics: { context: '1 orphan', cost: 'unreachable' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgM, dgMain, dgFeature, dgOrphan, dgE12, dgE13, dgE34, dgE2M, dgE4M, dgEOrphan, note('n3', 548, 180, 'Unreachable is not deleted. Two different fates, on a gc timer.', { w: 200, state: 'error', title: 'Lingering' })),
        { orphan: 'error', 'e-orphan': 'error' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [2, 11] },
    },
    {
      id: 'gd-10',
      beat: 'case',
      label: 'Shallow clones cut the graph',
      description:
        'git clone --depth 1 downloads the tip without its parents. Fast and small — until a command needs history the clone simply does not have.',
      metrics: { context: 'shallow', cost: 'parents missing' },
      scene: withStates(
        scene(dgC1, dgC2, dgC3, dgC4, dgM, dgMain, dgE12, dgE13, dgE34, dgE2M, dgE4M, note('n4', 548, 280, 'Deepen with git fetch --depth or unshallow when the graph is needed.', { w: 200, state: 'error', title: 'Cut off' })),
        { c1: 'error', 'e-12': 'error', 'e-13': 'error' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [11] },
    },
    {
      id: 'gd-11',
      beat: 'recap',
      label: 'History is a graph',
      description:
        'Backward pointers, fork points, two-parent merges. Refs name tips, reachability decides existence, and gc prunes what no ref can reach.',
      metrics: { context: 'DAG', cost: '5 reachable' },
      scene: withStates(
        scene(
          dgC1,
          dgC2,
          dgC3,
          dgC4,
          dgM,
          dgMain,
          dgFeature,
          dgE12,
          dgE13,
          dgE34,
          dgE2M,
          dgE4M,
          note('r1', 60, 160, 'Arrows point backward, always.', { w: 195, title: '1 · Parents' }),
          note('r2', 60, 220, 'Merges carry two parents.', { w: 195, title: '2 · Forks' }),
          note('r3', 550, 220, 'Reachability = existence.', { w: 195, title: '3 · Reach' }),
        ),
        { main: 'success', feature: 'success', m: 'success', c1: 'success' },
      ),
      codeRef: { file: 'dag.sh', highlightLines: [4, 5, 13, 18] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-objects',
  title: 'Objects',
  blurb: 'The content-addressed store: blobs, trees, commits, and the graph they quietly form.',
  lessons: [blobLesson, treeCommitLesson, dagLesson],
};
