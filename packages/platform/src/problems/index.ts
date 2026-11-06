/**
 * Problem framework: the practice-problem library logic every app shares (pure). Problems are
 * app registry entries; this lists, filters and facets anything shaped like `ProblemLike`
 * (level 1–5, title, tags with `company:<id>` styles, docs summary, functional requirements).
 */

export interface ProblemLike {
  level: number;
  title: string;
  tags: readonly string[];
  docs: { summary: string };
  requirements?: { functional?: readonly string[] };
}

/** Problems are tagged `company:<name>` for the "company style" filter; other tags are topics. */
export const COMPANY_TAG_PREFIX = 'company:';

export const LEVEL_LABELS: Readonly<Record<number, string>> = {
  1: 'Basic',
  2: 'Easy',
  3: 'Medium',
  4: 'Hard',
  5: 'Expert',
};

const COMPANY_NAMES: Readonly<Record<string, string>> = {
  x: 'X (Twitter)',
  meta: 'Meta',
  google: 'Google',
  amazon: 'Amazon',
  uber: 'Uber',
  lyft: 'Lyft',
  stripe: 'Stripe',
  paypal: 'PayPal',
  discord: 'Discord',
  netflix: 'Netflix',
  github: 'GitHub',
  bitly: 'Bitly',
  cloudflare: 'Cloudflare',
  pastebin: 'Pastebin',
};

export function companyLabel(id: string): string {
  return COMPANY_NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
}

export function companyStyles(p: { readonly tags: readonly string[] }): string[] {
  return p.tags
    .filter((t) => t.startsWith(COMPANY_TAG_PREFIX))
    .map((t) => t.slice(COMPANY_TAG_PREFIX.length));
}

export function topicTags(p: { readonly tags: readonly string[] }): string[] {
  return p.tags.filter((t) => !t.startsWith(COMPANY_TAG_PREFIX));
}

/** Problems, easiest first, then by title. */
export function sortProblems<P extends ProblemLike>(problems: readonly P[]): P[] {
  return [...problems].sort((a, b) => a.level - b.level || a.title.localeCompare(b.title));
}

export interface ProblemFilter {
  /** Exact level 1–5; undefined = any. */
  level?: number | undefined;
  /** Topic tag; undefined/'' = any. */
  tag?: string | undefined;
  /** Company id (without the `company:` prefix); undefined/'' = any. */
  company?: string | undefined;
  /** Case-insensitive text in title, summary, tags or requirements. */
  query?: string | undefined;
}

export function matchesFilter(p: ProblemLike, f: ProblemFilter): boolean {
  if (f.level !== undefined && p.level !== f.level) return false;
  if (f.tag && !topicTags(p).includes(f.tag)) return false;
  if (f.company && !companyStyles(p).includes(f.company)) return false;
  const q = f.query?.trim().toLowerCase();
  if (q) {
    const text = [
      p.title,
      p.docs.summary,
      ...p.tags,
      ...companyStyles(p).map(companyLabel),
      ...(p.requirements?.functional ?? []),
    ]
      .join(' ')
      .toLowerCase();
    if (!q.split(/\s+/).every((w) => text.includes(w))) return false;
  }
  return true;
}

export function filterProblems<P extends ProblemLike>(
  problems: readonly P[],
  f: ProblemFilter,
): P[] {
  return sortProblems(problems).filter((p) => matchesFilter(p, f));
}

export interface ProblemFacets {
  levels: number[];
  /** Topic tags with how many problems carry each, most common first. */
  tags: { tag: string; count: number }[];
  companies: { id: string; label: string; count: number }[];
}

export function problemFacets(problems: readonly ProblemLike[]): ProblemFacets {
  const levels = [...new Set(problems.map((p) => p.level))].sort((a, b) => a - b);
  const tagCounts = new Map<string, number>();
  const companyCounts = new Map<string, number>();
  for (const p of problems) {
    for (const t of topicTags(p)) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    for (const c of companyStyles(p)) companyCounts.set(c, (companyCounts.get(c) ?? 0) + 1);
  }
  const byCount = <T extends { count: number }>(a: T & { k: string }, b: T & { k: string }) =>
    b.count - a.count || a.k.localeCompare(b.k);
  return {
    levels,
    tags: [...tagCounts]
      .map(([tag, count]) => ({ tag, count, k: tag }))
      .sort(byCount)
      .map(({ tag, count }) => ({ tag, count })),
    companies: [...companyCounts]
      .map(([id, count]) => ({ id, label: companyLabel(id), count, k: companyLabel(id) }))
      .sort(byCount)
      .map(({ id, label, count }) => ({ id, label, count })),
  };
}
