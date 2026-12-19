import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, loadPrefs, PREFS_KEY, savePrefs } from './prefs';

describe('UI prefs', () => {
  it('defaults on missing or broken data, keeps valid values', () => {
    expect(loadPrefs({ getItem: () => null })).toEqual(DEFAULT_PREFS);
    expect(loadPrefs({ getItem: () => '{oops' })).toEqual(DEFAULT_PREFS);
    expect(
      loadPrefs({
        getItem: () => JSON.stringify({ theme: 'dark', drawerTab: 'nope', drawerOpen: false }),
      }),
    ).toEqual({ ...DEFAULT_PREFS, theme: 'dark', drawerOpen: false });
  });
  it('keeps a valid drawer size and drops a broken one', () => {
    const load = (v: object) => loadPrefs({ getItem: () => JSON.stringify(v) });
    expect(load({ drawerHeightPx: 320, drawerMaximized: true })).toMatchObject({
      drawerHeightPx: 320,
      drawerMaximized: true,
    });
    expect(load({ drawerHeightPx: 'tall', drawerMaximized: 1 })).toMatchObject({
      drawerHeightPx: null,
      drawerMaximized: false,
    });
  });
  it('saves under javalab.ui', () => {
    const saved: Record<string, string> = {};
    savePrefs({ ...DEFAULT_PREFS, palette: 'lld' }, { setItem: (k, v) => (saved[k] = v) });
    expect(JSON.parse(saved[PREFS_KEY]!)).toMatchObject({ palette: 'lld' });
  });
});
