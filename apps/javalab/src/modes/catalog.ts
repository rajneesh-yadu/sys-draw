/** What each mode can be started on (the mode picker's list), from the registry. */
import type { ModeId, Practice } from '@/core';
import {
  allPaletteItems,
  LESSON_TRACK_LABELS,
  PATTERN_CATEGORY_LABELS,
  type JavaLabRegistry,
} from '@/registry';
import { predictItems } from './practice';

export interface ModeItem {
  id: string;
  /** Practice kind of the board it starts, or 'problem' for LLD problems. */
  kind: Practice['kind'] | 'problem';
  title: string;
  subtitle: string;
}

export function modeItems(registry: JavaLabRegistry, mode: ModeId): ModeItem[] {
  switch (mode) {
    case 'learn':
      return [
        ...allPaletteItems(registry, 'lessons').map((i) => ({
          id: i.id,
          kind: 'lesson' as const,
          title: i.title,
          subtitle: i.subtitle,
        })),
        ...allPaletteItems(registry, 'patterns').map((i) => ({
          id: i.id,
          kind: 'pattern' as const,
          title: i.title,
          subtitle: `Pattern · ${i.subtitle}`,
        })),
      ];
    case 'predict':
      return predictItems(registry).map((p) => ({
        id: p.quiz.id,
        kind: 'quiz' as const,
        title: p.quiz.prompt,
        subtitle: p.lesson ? `${p.lesson.title} · ${LESSON_TRACK_LABELS[p.lesson.track]}` : 'Quiz',
      }));
    case 'debug':
      return [...registry.debugItems()]
        .sort((a, b) => a.level - b.level || a.title.localeCompare(b.title))
        .map((d) => ({
          id: d.id,
          kind: 'debug' as const,
          title: d.title,
          subtitle: `Level ${d.level} · ${d.bug.replace(/-/g, ' ')}`,
        }));
    case 'refactor':
      return registry
        .patterns()
        .filter((p) => p.refactor)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          id: p.id,
          kind: 'refactor' as const,
          title: p.refactor!.title,
          subtitle: `${p.name} · ${PATTERN_CATEGORY_LABELS[p.category]}`,
        }));
    case 'guided-lld':
    case 'interview':
      return allPaletteItems(registry, 'lld').map((i) => ({
        id: i.id,
        kind: 'problem' as const,
        title: i.title,
        subtitle: i.subtitle,
      }));
    case 'sandbox':
      return [];
  }
}
