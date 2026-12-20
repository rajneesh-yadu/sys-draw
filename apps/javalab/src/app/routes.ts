/**
 * JavaLab URLs. In the host the app lives under `/javalab`; standalone dev serves it at `/`.
 * A board has its own URL, `/javalab/board/<id>` (the bridge, B01, links SysDraw nodes to these);
 * the query string (e.g. `?from=sysdraw:…`) is kept untouched.
 */
export const HOST_PREFIX = '/javalab';

/** '/javalab' inside the host, '' when JavaLab runs on its own. */
export function basePath(pathname: string): string {
  return pathname === HOST_PREFIX || pathname.startsWith(`${HOST_PREFIX}/`) ? HOST_PREFIX : '';
}

export function boardIdFromPath(pathname: string): string | undefined {
  const rest = pathname.slice(basePath(pathname).length);
  const m = /^\/board\/([^/]+)\/?$/.exec(rest);
  if (!m?.[1]) return undefined;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return undefined;
  }
}

export function boardPath(base: string, boardId: string): string {
  return `${base}/board/${encodeURIComponent(boardId)}`;
}

export function shareSlugFromPath(pathname: string): string | undefined {
  const rest = pathname.slice(basePath(pathname).length);
  const m = /^\/share\/([^/]+)\/?$/.exec(rest);
  if (!m?.[1]) return undefined;
  try {
    return decodeURIComponent(m[1]).trim().toLowerCase() || undefined;
  } catch {
    return undefined;
  }
}
