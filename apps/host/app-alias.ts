/**
 * Each app's sources import their own `src/` as `@/...` (the app's tsconfig/Vite alias). The host
 * bundles several apps, so `@/` must resolve per importer: a file under apps/<app>/ gets
 * apps/<app>/src. Used for both the main build and worker bundles.
 */
import path from 'node:path';
import type { Plugin } from 'vite';

export function appAlias(appsDir: string): Plugin {
  return {
    name: 'host-app-alias',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!source.startsWith('@/') || !importer) return null;
      const rel = path.relative(appsDir, importer.split('?')[0]!);
      const app = rel.split(path.sep)[0];
      if (!app || rel.startsWith('..')) return null;
      const target = path.join(appsDir, app, 'src', source.slice(2));
      return this.resolve(target, importer, { ...options, skipSelf: true });
    },
  };
}
