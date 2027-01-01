/**
 * Content validator — mechanical QA across every course's lesson data.
 * Catches broken references, impossible geometry, missing beats/sources,
 * catalog drift, and dangling codeRefs before they reach a learner.
 *
 * Run: node scripts/validate-content.mjs   (exit 1 on errors)
 *
 * Bundling uses Vite's SSR build (Vite 8 ships Rolldown, not esbuild).
 */
import { build } from 'vite';
import { pathToFileURL } from 'node:url';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = `${here}.validate-dist`;
rmSync(outDir, { recursive: true, force: true });

await build({
  configFile: `${here}../vite.config.ts`,
  root: `${here}..`,
  logLevel: 'silent',
  build: {
    ssr: `${here}validate-entry.ts`,
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: [] },
  },
});

const { run } = await import(pathToFileURL(`${outDir}/validate-entry.js`).href);
const failed = run();
rmSync(outDir, { recursive: true, force: true });
process.exitCode = failed ? 1 : 0;
