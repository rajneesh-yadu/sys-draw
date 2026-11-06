#!/usr/bin/env node
// Re-records the collection fixtures with the local runner (`pnpm runner` first):
//   node scripts/record-collection-fixtures.mjs [fixture...]   (from apps/javalab)
//   node scripts/record-collection-fixtures.mjs --threads [fixture...]   (J13 thread fixtures)
// Sends every class the renderer registry matches as a render hint, so traces carry internals.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const threads = process.argv.includes('--threads');
const here = join(app, threads ? 'src/views/threads/fixtures' : 'src/views/collections/fixtures');
// The deadlock never ends: stop it after 4 s instead of the default 10 s.
const LIMITS = { deadlock: { timeoutMs: 4000 } };
const renderers = join(app, 'src/registry/renderers');
const url = process.env.JAVALAB_RUNNER_URL ?? 'http://127.0.0.1:7071';

const renderHints = [];
for (const d of readdirSync(renderers)) {
  const entry = join(renderers, d, 'entry.ts');
  try {
    const m = /matches:\s*\[([^\]]*)\]/.exec(readFileSync(entry, 'utf8'));
    for (const s of m?.[1].matchAll(/'([^']+)'/g) ?? []) renderHints.push(s[1]);
  } catch {
    // not an entry folder
  }
}

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.java') ? [p] : [];
  });

const wanted = process.argv.slice(2).filter((a) => a !== '--threads');
const fixtures = readdirSync(here).filter(
  (d) => statSync(join(here, d)).isDirectory() && (wanted.length === 0 || wanted.includes(d)),
);
for (const name of fixtures) {
  const filesDir = join(here, name, 'files');
  const files = walk(filesDir)
    .sort()
    .map((p) => ({ path: relative(filesDir, p), content: readFileSync(p, 'utf8') }));
  const res = await fetch(`${url}/trace`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      files,
      renderHints,
      ...(threads && LIMITS[name] ? { limits: LIMITS[name] } : {}),
    }),
  });
  const trace = { ...(await res.json()), source: 'recorded' };
  const out = join(here, name, 'trace.json');
  writeFileSync(out, `${JSON.stringify(trace, null, 2)}\n`);
  try {
    execFileSync('npx', ['prettier', '--write', out], { stdio: 'ignore' });
  } catch {
    // prettier is optional
  }
  console.log(`${name}: ${trace.outcome}, ${trace.steps?.length ?? 0} steps`);
}
