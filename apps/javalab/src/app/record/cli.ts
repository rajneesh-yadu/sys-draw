/**
 * `pnpm javalab:record <folder>…` — re-record registry traces with the local runner.
 * The Node launcher (apps/javalab/scripts/record.mjs) loads this file through Vite, so it can use
 * the real registry (import.meta.glob) and the runner client; file system access comes in `deps`.
 */
import { registry, recordingTargets, targetsUnder, type RecordingTarget } from '@/registry';
import {
  createRunnerClient,
  isRunnerError,
  recordTrace,
  RUNNER_START_COMMAND,
  traceJson,
  type RunnerClient,
} from '@/runner-client';
import type { JavaLabRegistry } from '@/registry';
import { renderHints } from '@/views';

export const RECORD_USAGE = `Usage: pnpm javalab:record <folder>... | --all  [--main <class>] [--url <runner url>] [--dry-run]

  <folder>   a registry item folder (or a parent such as lessons/core), as a path from the
             current directory or relative to apps/javalab/src/registry
  --all      every item that names a trace.json
  --main     main class when the code has more than one main method
  --url      runner address (default http://127.0.0.1:7071)
  --dry-run  list what would be recorded, without calling the runner

The runner must be running: ${RUNNER_START_COMMAND}`;

export interface RecordDeps {
  /** Absolute path of apps/javalab/src/registry. */
  registryDir: string;
  cwd: string;
  writeFile(absPath: string, text: string): Promise<void>;
  /** Formats JSON the way the repo's prettier does (optional; identity when absent). */
  format?(text: string, absPath: string): Promise<string>;
  log(line: string): void;
  error(line: string): void;
  /** Tests inject these. */
  client?: Pick<RunnerClient, 'health' | 'trace'>;
  registry?: JavaLabRegistry;
}

interface Args {
  folders: string[];
  all: boolean;
  main?: string;
  url?: string;
  dryRun: boolean;
  help: boolean;
}

export function parseRecordArgs(argv: readonly string[]): Args | string {
  const a: Args = { folders: [], all: false, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i]!;
    if (v === '--') continue;
    if (v === '--all') a.all = true;
    else if (v === '--dry-run') a.dryRun = true;
    else if (v === '--help' || v === '-h') a.help = true;
    else if (v === '--main' || v === '--url') {
      const next = argv[++i];
      if (!next) return `${v} needs a value`;
      if (v === '--main') a.main = next;
      else a.url = next;
    } else if (v.startsWith('--')) return `Unknown option ${v}`;
    else a.folders.push(v);
  }
  if (!a.help && !a.all && a.folders.length === 0) return 'Name a folder or pass --all';
  return a;
}

const join = (...parts: string[]) =>
  parts
    .join('/')
    .replace(/\\/g, '/')
    .replace(/\/{2,}/g, '/');

/** Normalise a/./b/../c → a/c (POSIX style; absolute paths keep their leading slash). */
function normalisePath(p: string): string {
  const abs = p.startsWith('/');
  const out: string[] = [];
  for (const part of p.replace(/\\/g, '/').split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return `${abs ? '/' : ''}${out.join('/')}`;
}

/** A folder argument → path relative to the registry dir, or null when it is outside it. */
export function registryRelative(arg: string, cwd: string, registryDir: string): string | null {
  const reg = normalisePath(registryDir);
  const candidates = arg.startsWith('/') ? [arg] : [join(cwd, arg), join(reg, arg)];
  for (const c of candidates) {
    const abs = normalisePath(c);
    if (abs === reg) return '';
    if (abs.startsWith(`${reg}/`)) return abs.slice(reg.length + 1);
  }
  return null;
}

export async function runRecord(argv: readonly string[], deps: RecordDeps): Promise<number> {
  const args = parseRecordArgs(argv);
  if (typeof args === 'string') {
    deps.error(`${args}\n\n${RECORD_USAGE}`);
    return 2;
  }
  if (args.help) {
    deps.log(RECORD_USAGE);
    return 0;
  }

  const all = recordingTargets(deps.registry ?? registry);
  let targets: RecordingTarget[] = [];
  if (args.all) targets = all;
  else {
    for (const f of args.folders) {
      const rel = registryRelative(f, deps.cwd, deps.registryDir);
      const found = rel === null ? [] : targetsUnder(all, rel);
      if (found.length === 0) {
        deps.error(
          rel === null
            ? `${f} is not inside ${deps.registryDir}`
            : `No item with a trace under ${rel || 'the registry'} (folders: ${all.map((t) => t.folder).join(', ')})`,
        );
        return 1;
      }
      for (const t of found) if (!targets.includes(t)) targets.push(t);
    }
  }

  if (args.dryRun) {
    for (const t of targets) deps.log(`${t.folder}/${t.trace}  (${t.id}, ${t.files.length} files)`);
    return 0;
  }

  const client = deps.client ?? createRunnerClient(args.url ? { baseUrl: args.url } : {});
  try {
    const h = await client.health();
    deps.log(`Runner ${h.version} (JDK ${h.jdk})`);
  } catch (e) {
    deps.error(isRunnerError(e) ? e.message : String(e));
    return 1;
  }

  let failed = 0;
  for (const t of targets) {
    const label = `${t.folder}/${t.trace}`;
    try {
      const trace = await recordTrace(client, t.files, {
        ...(args.main ? { mainClass: args.main } : {}),
        renderHints: renderHints(),
      });
      const path = join(deps.registryDir, t.folder, t.trace);
      const json = traceJson(trace);
      await deps.writeFile(path, deps.format ? await deps.format(json, path) : json);
      const note =
        trace.outcome === 'ok'
          ? ''
          : ` — outcome ${trace.outcome}${trace.error ? ` (${trace.error.type})` : ''}`;
      deps.log(`✓ ${label}: ${trace.steps.length} steps${note}`);
    } catch (e) {
      failed++;
      deps.error(`✗ ${label}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (targets.length > 1) deps.log(`${targets.length - failed}/${targets.length} recorded`);
  if (targets.length > 0 && failed === 0) {
    deps.log('Narration is keyed by step number: check each entry.ts against the new traces.');
  }
  return failed === 0 ? 0 : 1;
}
