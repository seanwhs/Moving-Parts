/**
 * Bakes the configured base path into dist/404.html.
 *
 * GitHub Pages only serves 404.html for unknown routes, so that file must
 * redirect visitors to the app root. The root differs between project pages
 * ("/<repo>/") and custom domains ("/"), and public/ files are copied
 * verbatim by Vite — hence this post-build step.
 *
 * Run automatically by `npm run build` (see package.json).
 */
import { readFileSync, writeFileSync } from 'node:fs';

const raw = (process.env.VITE_BASE_PATH ?? '').trim();
const base = !raw || raw === '/' ? '' : '/' + raw.replace(/^\/+|\/+$/g, '');

const template = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');
const baked = template.replaceAll('__BASE__', base);
writeFileSync(new URL('../dist/404.html', import.meta.url), baked);

console.log(`[write-404] baked base="${base || '/'}" into dist/404.html`);
