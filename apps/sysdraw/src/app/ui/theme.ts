/**
 * S21: dark / light / system theme — the platform UI-kit theme (M01) fed from the UI prefs store.
 * The resolved theme is the `dark` class on <html>; modules never read the preference.
 */
import { useThemePreference, type ResolvedTheme } from '@repo/platform/ui';
import { useStore } from 'zustand';
import type { UiStore } from './ui-store';

export {
  applyTheme,
  DARK_QUERY,
  resolveTheme,
  THEME_LABEL,
  type ResolvedTheme,
} from '@repo/platform/ui';

/** Keep <html> in sync with the preference and, for "system", with the OS setting. */
export function useThemeEffect(ui: UiStore): ResolvedTheme {
  return useThemePreference(useStore(ui, (s) => s.prefs.theme));
}
