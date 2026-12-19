import { describe, expect, it } from 'vitest';
import {
  clampDrawerHeight,
  DRAWER_KEY_STEP,
  DRAWER_MIN_HEIGHT,
  DRAWER_PAGE_STEP,
  drawerBodyHeight,
  resizeByKey,
} from './drawer-size';

describe('drawer size', () => {
  it('clamps heights and falls back on bad numbers', () => {
    expect(clampDrawerHeight(10)).toBe(DRAWER_MIN_HEIGHT);
    expect(clampDrawerHeight(300.4)).toBe(300);
    expect(clampDrawerHeight(Number.NaN)).toBe(DRAWER_MIN_HEIGHT);
  });

  it('body height: automatic until resized, capped by the window, maximised fills the cap', () => {
    expect(drawerBodyHeight({ heightPx: null, maximized: false })).toBeUndefined();
    expect(drawerBodyHeight({ heightPx: 300, maximized: false })).toBe(
      'min(300px, calc(100dvh - 16rem))',
    );
    expect(drawerBodyHeight({ heightPx: null, maximized: true })).toBe('calc(100dvh - 16rem)');
  });

  it('keys resize from the measured height while automatic', () => {
    const auto = { heightPx: null, maximized: false };
    expect(resizeByKey('ArrowUp', auto, 144)).toEqual({
      heightPx: 144 + DRAWER_KEY_STEP,
      maximized: false,
    });
    expect(resizeByKey('PageDown', { heightPx: 400, maximized: true }, 0)).toEqual({
      heightPx: 400 - DRAWER_PAGE_STEP,
      maximized: false,
    });
    expect(resizeByKey('Home', auto, 300)?.heightPx).toBe(DRAWER_MIN_HEIGHT);
    expect(resizeByKey('End', auto, 300)).toEqual({ heightPx: null, maximized: true });
    expect(resizeByKey('Enter', { heightPx: 200, maximized: true }, 0)?.maximized).toBe(false);
    expect(resizeByKey('x', auto, 300)).toBeNull();
  });
});
