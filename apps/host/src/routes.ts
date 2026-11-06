/**
 * Host routes: each app lives under its own path prefix on one origin (so all apps share one
 * IndexedDB workspace). An app is a lazily imported module with `mount(el) → unmount`.
 */
export type Unmount = () => void;
export interface MountableApp {
  mount(el: HTMLElement): Promise<Unmount> | Unmount;
}

export interface AppRoute {
  id: 'sysdraw' | 'javalab';
  /** Path prefix, e.g. '/sysdraw'. */
  prefix: string;
  title: string;
  load: () => Promise<MountableApp>;
}

export type Resolved = { kind: 'app'; route: AppRoute } | { kind: 'redirect'; to: string };

/** `/` (and anything unknown) goes to the default app; `/sysdraw/...` mounts SysDraw, etc. */
export function resolveRoute(pathname: string, routes: readonly AppRoute[]): Resolved {
  const path = pathname.replace(/\/+$/, '') || '/';
  const route = routes.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`));
  if (route) return { kind: 'app', route };
  return { kind: 'redirect', to: routes[0]!.prefix };
}
