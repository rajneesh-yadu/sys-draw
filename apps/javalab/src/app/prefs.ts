/** Per-device UI preferences (theme, bottom drawer), kept in localStorage under 'javalab.ui'. */
import type { ThemePref } from '@repo/platform/ui';
import { DRAWER_TABS, type DrawerTab } from '@/core';

export { DRAWER_TABS, type DrawerTab } from '@/core';

export const PALETTE_SECTIONS = ['lessons', 'patterns', 'lld', 'sandbox'] as const;
export type PaletteSection = (typeof PALETTE_SECTIONS)[number];

export interface UiPrefs {
  theme: ThemePref;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
  /** Drawer body height after a resize (px); null = automatic per-tab height (J22b). */
  drawerHeightPx: number | null;
  drawerMaximized: boolean;
  palette: PaletteSection;
}

export const PREFS_KEY = 'javalab.ui';
export const DEFAULT_PREFS: UiPrefs = {
  theme: 'system',
  drawerOpen: true,
  drawerTab: 'console',
  drawerHeightPx: null,
  drawerMaximized: false,
  palette: 'sandbox',
};

const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;

export function loadPrefs(
  storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage,
): UiPrefs {
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(PREFS_KEY) ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) raw = parsed as Record<string, unknown>;
  } catch {
    // Unreadable prefs: defaults.
  }
  return {
    theme: oneOf(['system', 'light', 'dark'], raw.theme, DEFAULT_PREFS.theme),
    drawerOpen: typeof raw.drawerOpen === 'boolean' ? raw.drawerOpen : DEFAULT_PREFS.drawerOpen,
    drawerTab: oneOf(DRAWER_TABS, raw.drawerTab, DEFAULT_PREFS.drawerTab),
    drawerHeightPx:
      typeof raw.drawerHeightPx === 'number' && Number.isFinite(raw.drawerHeightPx)
        ? raw.drawerHeightPx
        : DEFAULT_PREFS.drawerHeightPx,
    drawerMaximized:
      typeof raw.drawerMaximized === 'boolean'
        ? raw.drawerMaximized
        : DEFAULT_PREFS.drawerMaximized,
    palette: oneOf(PALETTE_SECTIONS, raw.palette, DEFAULT_PREFS.palette),
  };
}

export function savePrefs(
  prefs: UiPrefs,
  storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage,
): void {
  try {
    storage?.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage full or blocked: preferences are not essential.
  }
}
