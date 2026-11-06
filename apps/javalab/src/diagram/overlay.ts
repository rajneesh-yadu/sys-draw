/**
 * Overlays drawn on top of the class diagram (J14): pattern roles (a coloured ring and a role chip
 * per box, plus a legend) and finding badges per box. The diagram does not know about rules or
 * patterns: the app builds these plain objects from the review.
 */
export type OverlayTone = 0 | 1 | 2 | 3 | 4;

export interface DiagramOverlay {
  /** Legend heading, e.g. "Strategy · high confidence". */
  title: string;
  /** Type FQN → its role. Types without a role are dimmed. */
  roles: Record<string, { role: string; tone: OverlayTone }>;
  /** Roles in display order. */
  legend: { role: string; tone: OverlayTone }[];
}

export type BadgeSeverity = 'error' | 'warn' | 'info';

/** Type FQN → number of findings on it and the worst severity. */
export type DiagramBadges = Record<string, { count: number; severity: BadgeSeverity }>;

/** Literal class strings (Tailwind scans for them). */
export const TONE_CLASSES: Record<OverlayTone, { box: string; chip: string; swatch: string }> = {
  0: {
    box: 'border-violet-500 ring-2 ring-violet-300 dark:ring-violet-700',
    chip: 'bg-violet-600 text-white',
    swatch: 'bg-violet-500',
  },
  1: {
    box: 'border-emerald-500 ring-2 ring-emerald-300 dark:ring-emerald-700',
    chip: 'bg-emerald-600 text-white',
    swatch: 'bg-emerald-500',
  },
  2: {
    box: 'border-sky-500 ring-2 ring-sky-300 dark:ring-sky-700',
    chip: 'bg-sky-600 text-white',
    swatch: 'bg-sky-500',
  },
  3: {
    box: 'border-orange-500 ring-2 ring-orange-300 dark:ring-orange-700',
    chip: 'bg-orange-600 text-white',
    swatch: 'bg-orange-500',
  },
  4: {
    box: 'border-pink-500 ring-2 ring-pink-300 dark:ring-pink-700',
    chip: 'bg-pink-600 text-white',
    swatch: 'bg-pink-500',
  },
};

export const BADGE_CLASSES: Record<BadgeSeverity, string> = {
  error: 'bg-red-600 text-white',
  warn: 'bg-amber-500 text-white',
  info: 'bg-sky-500 text-white',
};

const RANK: Record<BadgeSeverity, number> = { error: 0, warn: 1, info: 2 };

/** Counts findings per type (each finding counts once for every type it names). */
export function badgesFrom(
  findings: readonly { severity: BadgeSeverity; types: readonly string[] }[],
): DiagramBadges {
  const out: DiagramBadges = {};
  for (const f of findings) {
    for (const fqn of new Set(f.types)) {
      const b = out[fqn];
      if (!b) out[fqn] = { count: 1, severity: f.severity };
      else {
        b.count++;
        if (RANK[f.severity] < RANK[b.severity]) b.severity = f.severity;
      }
    }
  }
  return out;
}

/** Roles in a fixed order → tones 0..4 (cycling). */
export function overlayFrom(
  title: string,
  roleOrder: readonly string[],
  roles: readonly { fqn: string; role: string }[],
): DiagramOverlay {
  const tone = (role: string) => {
    const i = roleOrder.indexOf(role);
    return ((i < 0 ? roleOrder.length : i) % 5) as OverlayTone;
  };
  const used = roleOrder.filter((r) => roles.some((x) => x.role === r));
  return {
    title,
    roles: Object.fromEntries(roles.map((r) => [r.fqn, { role: r.role, tone: tone(r.role) }])),
    legend: used.map((role) => ({ role, tone: tone(role) })),
  };
}
