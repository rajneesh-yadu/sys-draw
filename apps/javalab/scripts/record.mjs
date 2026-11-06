#!/usr/bin/env node
// pnpm javalab:record <folder>... | --all — re-record registry traces with the local runner.
// Loads src/app/record/cli.ts through Vite (aliases, import.meta.glob), gives it the file system.
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, createServerModuleRunner } from 'vite';

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const registryDir = resolve(appDir, 'src/registry');
// pnpm runs scripts from the package folder; INIT_CWD is where the user typed the command.
const cwd = process.env.INIT_CWD ?? process.cwd();

let prettier;
try {
  prettier = await import('prettier');
} catch {
  prettier = null;
}

const server = await createServer({
  root: appDir,
  configFile: resolve(appDir, 'vite.config.ts'),
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const runner = createServerModuleRunner(server.environments.ssr, { hmr: false });
let code = 1;
try {
  const { runRecord } = await runner.import(resolve(appDir, 'src/app/record/cli.ts'));
  code = await runRecord(process.argv.slice(2), {
    registryDir,
    cwd,
    writeFile: (path, text) => writeFile(path, text, 'utf8'),
    format: async (text, path) => {
      if (!prettier) return text;
      const options = (await prettier.resolveConfig(path)) ?? {};
      return prettier.format(text, { ...options, filepath: path });
    },
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  });
} catch (e) {
  console.error(e instanceof Error ? (e.stack ?? e.message) : e);
} finally {
  await runner.close();
  await server.close();
}
process.exit(code);
