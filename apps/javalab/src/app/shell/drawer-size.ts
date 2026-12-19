/**
 * Bottom drawer size (J22b; same rules as SysDraw's metrics drawer). Pure helpers shared by the
 * drawer and the prefs. `heightPx: null` = not resized yet: the drawer keeps its automatic
 * per-tab height (taller for Memory, Sequence, Collections, Threads and Findings).
 */

export interface DrawerSize {
  /** Body height when not maximised (px); null = automatic. */
  heightPx: number | null;
  /** Take most of the window (leaves the top bar, tabs, run bar and a strip of code). */
  maximized: boolean;
}

export const DRAWER_MIN_HEIGHT = 96;
export const DRAWER_MAX_HEIGHT = 2000;
/** Arrow-key step and Page Up/Down step (px). */
export const DRAWER_KEY_STEP = 24;
export const DRAWER_PAGE_STEP = 120;
/**
 * What the drawer always leaves above itself: top bar (2.5 rem) + board tabs (~2.25 rem) + run bar
 * (~2.25 rem) + drawer tab strip (~2 rem) + at least ~7 rem of the Coding | Workflow panes.
 */
export const DRAWER_RESERVED = '16rem';

export function clampDrawerHeight(px: number): number {
  if (!Number.isFinite(px)) return DRAWER_MIN_HEIGHT;
  return Math.round(Math.min(DRAWER_MAX_HEIGHT, Math.max(DRAWER_MIN_HEIGHT, px)));
}

/** CSS height of the drawer body, or undefined for the automatic per-tab height. */
export function drawerBodyHeight(size: DrawerSize): string | undefined {
  const cap = `calc(100dvh - ${DRAWER_RESERVED})`;
  if (size.maximized) return cap;
  if (size.heightPx === null) return undefined;
  return `min(${clampDrawerHeight(size.heightPx)}px, ${cap})`;
}

/**
 * Keyboard resizing on the separator (WAI-ARIA window splitter): ↑/↓ by a step, Page Up/Down by a
 * bigger step, Home = minimum, End = maximised, Enter = toggle maximised. `measuredPx` is the
 * body's current height (the starting point while the height is automatic). Null for other keys.
 */
export function resizeByKey(key: string, size: DrawerSize, measuredPx: number): DrawerSize | null {
  const h = size.heightPx ?? measuredPx;
  switch (key) {
    case 'ArrowUp':
      return { heightPx: clampDrawerHeight(h + DRAWER_KEY_STEP), maximized: false };
    case 'ArrowDown':
      return { heightPx: clampDrawerHeight(h - DRAWER_KEY_STEP), maximized: false };
    case 'PageUp':
      return { heightPx: clampDrawerHeight(h + DRAWER_PAGE_STEP), maximized: false };
    case 'PageDown':
      return { heightPx: clampDrawerHeight(h - DRAWER_PAGE_STEP), maximized: false };
    case 'Home':
      return { heightPx: DRAWER_MIN_HEIGHT, maximized: false };
    case 'End':
      return { heightPx: size.heightPx, maximized: true };
    case 'Enter':
      return { heightPx: size.heightPx, maximized: !size.maximized };
    default:
      return null;
  }
}
