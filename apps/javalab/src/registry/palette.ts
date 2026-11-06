/**
 * Palette lists (Lessons, Patterns, LLD) built from the registry: one row per entry, a search box
 * (every word must match title, id, group or tags) and one filter per section (lesson track,
 * pattern category, LLD level). Pure functions; the shell renders them.
 */
import { LESSON_TRACKS, PATTERN_CATEGORIES, type LessonTrack } from '@/core';
import type { JavaLabRegistry } from './build';

export type PaletteListSection = 'lessons' | 'patterns' | 'lld';

export interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  /** Filter value this item belongs to (track, category or level). */
  group: string;
  tags: string[];
}

export interface PaletteFilter {
  label: string;
  /** Empty value = all. */
  options: { value: string; label: string }[];
}

export const LESSON_TRACK_LABELS: Record<LessonTrack, string> = {
  core: 'Core Java',
  oop: 'OOP',
  collections: 'Collections',
  concurrency: 'Concurrency',
  jvm: 'JVM',
  modern: 'Modern Java',
};

export const PATTERN_CATEGORY_LABELS: Record<(typeof PATTERN_CATEGORIES)[number], string> = {
  creational: 'Creational',
  structural: 'Structural',
  behavioral: 'Behavioral',
  'microservice-java': 'Microservices (Java)',
  principle: 'Principles',
};

const LEVELS = ['1', '2', '3', '4', '5'];

export const PALETTE_FILTERS: Record<PaletteListSection, PaletteFilter> = {
  lessons: {
    label: 'Track',
    options: LESSON_TRACKS.map((t) => ({ value: t, label: LESSON_TRACK_LABELS[t] })),
  },
  patterns: {
    label: 'Category',
    options: PATTERN_CATEGORIES.map((c) => ({ value: c, label: PATTERN_CATEGORY_LABELS[c] })),
  },
  lld: { label: 'Level', options: LEVELS.map((l) => ({ value: l, label: `Level ${l}` })) },
};

export function allPaletteItems(
  registry: JavaLabRegistry,
  section: PaletteListSection,
): PaletteItem[] {
  switch (section) {
    case 'lessons':
      return registry
        .lessons()
        .map((l) => ({
          id: l.id,
          title: l.title,
          subtitle: `${LESSON_TRACK_LABELS[l.track]} · level ${l.level}`,
          group: l.track,
          tags: [],
          rank: LESSON_TRACKS.indexOf(l.track) * 10 + l.level,
        }))
        .sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title))
        .map(({ rank: _rank, ...item }) => item);
    case 'patterns':
      return registry
        .patterns()
        .map((p) => ({
          id: p.id,
          title: p.name,
          subtitle: PATTERN_CATEGORY_LABELS[p.category],
          group: p.category,
          tags: [],
          rank: PATTERN_CATEGORIES.indexOf(p.category),
        }))
        .sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title))
        .map(({ rank: _rank, ...item }) => item);
    case 'lld':
      return registry
        .lldProblems()
        .map((p) => ({
          id: p.id,
          title: p.title,
          subtitle: [`Level ${p.level}`, ...p.tags].join(' · '),
          group: String(p.level),
          tags: p.tags,
        }))
        .sort((a, b) => a.group.localeCompare(b.group) || a.title.localeCompare(b.title));
  }
}

export function filterPaletteItems(
  items: readonly PaletteItem[],
  { query = '', group = '' }: { query?: string; group?: string } = {},
): PaletteItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (group && item.group !== group) return false;
    if (words.length === 0) return true;
    const text = [item.title, item.id, item.subtitle, ...item.tags].join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
