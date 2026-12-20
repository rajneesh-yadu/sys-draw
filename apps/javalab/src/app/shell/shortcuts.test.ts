/** J21 keyboard shortcuts: the data, key matching per platform, and dispatch rules. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  createShortcutRegistry,
  formatKeys,
  matchesCombo,
  parseKeys,
  SHORTCUTS,
  type ShortcutDef,
} from './shortcuts';

const ShortcutSchema = z.object({
  id: z.string().regex(/^[a-z]+(\.[a-z0-9-]+)+$/),
  keys: z
    .string()
    .regex(/^((Mod|Ctrl|Alt|Shift)\+)*([A-Z0-9/?\\.[\]]|Enter|F[0-9]{1,2}|Arrow(Left|Right|Up|Down))$/),
  label: z.string().min(1),
  group: z.enum(['Run', 'Trace player', 'Layout', 'Predict', 'Help']),
  whileTyping: z.boolean(),
});

function key(
  k: string,
  init: Partial<KeyboardEventInit> & { code?: string } = {},
  target: EventTarget = document.body,
) {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  Object.defineProperty(e, 'target', { value: target });
  return e;
}

afterEach(() => document.body.replaceChildren());

describe('shortcuts', () => {
  it('every shortcut is valid data, with a unique id and a unique key', () => {
    for (const d of SHORTCUTS) expect(ShortcutSchema.safeParse(d).success, d.id).toBe(true);
    expect(new Set(SHORTCUTS.map((d) => d.id)).size).toBe(SHORTCUTS.length);
    expect(new Set(SHORTCUTS.map((d) => d.keys)).size).toBe(SHORTCUTS.length);
  });

  it('keys that fire while typing always carry a modifier or are function keys', () => {
    for (const d of SHORTCUTS.filter((s) => s.whileTyping)) {
      const c = parseKeys(d.keys);
      expect(c.mod || c.ctrl || c.alt || /^F\d+$/.test(c.key), d.id).toBe(true);
    }
  });

  it('Mod is ⌘ on a Mac and Ctrl elsewhere; letters and digits match by physical key', () => {
    const run = parseKeys('Mod+Enter');
    expect(matchesCombo(run, key('Enter', { metaKey: true }), true)).toBe(true);
    expect(matchesCombo(run, key('Enter', { ctrlKey: true }), true)).toBe(false);
    expect(matchesCombo(run, key('Enter', { ctrlKey: true }), false)).toBe(true);
    expect(matchesCombo(run, key('Enter', { ctrlKey: true, shiftKey: true }), false)).toBe(false);
    // Alt+1 on a Mac types "¡"; the code still says Digit1
    expect(matchesCombo(parseKeys('Alt+1'), key('¡', { altKey: true, code: 'Digit1' }), true)).toBe(
      true,
    );
    expect(matchesCombo(parseKeys('N'), key('n', { code: 'KeyN' }), false)).toBe(true);
    expect(
      matchesCombo(parseKeys('Shift+?'), key('?', { shiftKey: true, code: 'Slash' }), false),
    ).toBe(true);
    expect(matchesCombo(parseKeys('/'), key('/', { code: 'Slash' }), false)).toBe(true);
    expect(formatKeys('Mod+Shift+Enter', true)).toBe('⌘ ⇧ Enter');
    expect(formatKeys('Mod+Shift+Enter', false)).toBe('Ctrl+Shift+Enter');
    expect(formatKeys('Shift+?', false)).toBe('?');
    expect(() => parseKeys('Hyper+X')).toThrow(/Bad shortcut/);
  });

  it('J22 layout keys: arrows and backslash match, show per platform, never fire while typing', () => {
    const ids = [
      'layout.docks',
      'layout.dock.left',
      'layout.dock.left.mod',
      'layout.dock.left.bracket',
      'layout.dock.right',
      'layout.dock.right.mod',
      'layout.dock.right.bracket',
      'layout.split.coding',
      'layout.split.workflow',
      'layout.split.reset',
      'layout.tab.earlier',
      'layout.tab.later',
    ];
    for (const id of ids) {
      const d = SHORTCUTS.find((s) => s.id === id);
      expect(d, id).toBeDefined();
      expect(d!.group).toBe('Layout');
      expect(d!.whileTyping, id).toBe(false);
    }
    const keys = (id: string) => SHORTCUTS.find((s) => s.id === id)!.keys;
    expect(keys('layout.docks')).toBe('Mod+\\');
    expect(matchesCombo(parseKeys(keys('layout.docks')), key('\\', { ctrlKey: true }), false)).toBe(
      true,
    );
    expect(
      matchesCombo(
        parseKeys(keys('layout.dock.left')),
        key('ArrowLeft', { ctrlKey: true, altKey: true }),
        false,
      ),
    ).toBe(true);
    // Ctrl+Shift+Left is the tab move, not the dock toggle
    const shiftLeft = key('ArrowLeft', { ctrlKey: true, shiftKey: true });
    expect(matchesCombo(parseKeys(keys('layout.dock.left')), shiftLeft, false)).toBe(false);
    expect(matchesCombo(parseKeys(keys('layout.tab.earlier')), shiftLeft, false)).toBe(true);
    expect(
      matchesCombo(
        parseKeys(keys('layout.split.reset')),
        key('0', { metaKey: true, altKey: true, code: 'Digit0' }),
        true,
      ),
    ).toBe(true);
    expect(formatKeys('Mod+Alt+ArrowLeft', false)).toBe('Ctrl+Alt+Left');
    expect(formatKeys('Mod+Alt+ArrowLeft', true)).toBe('⌘ ⌥ ←');
    expect(formatKeys('Mod+\\', true)).toBe('⌘ \\');
    expect(matchesCombo(parseKeys('Mod+B'), key('b', { metaKey: true, code: 'KeyB' }), true)).toBe(
      true,
    );
    expect(matchesCombo(parseKeys('['), key('[', { code: 'BracketLeft' }), false)).toBe(true);
    expect(
      matchesCombo(parseKeys('Mod+.'), key('.', { ctrlKey: true, code: 'Period' }), false),
    ).toBe(true);
    expect(matchesCombo(parseKeys(']'), key(']', { code: 'BracketRight' }), false)).toBe(true);

    const reg = createShortcutRegistry();
    const handler = vi.fn(() => true);
    reg.bind('layout.docks', handler);
    const field = document.createElement('input');
    document.body.append(field);
    expect(reg.dispatch(key('\\', { ctrlKey: true }, field), false)).toBe(false);
    expect(handler).not.toHaveBeenCalled();
    expect(reg.dispatch(key('\\', { ctrlKey: true }), false)).toBe(true);
    expect(handler).toHaveBeenCalledOnce();
  });

  it('dispatch: newest handler first, false passes on, typing and dialogs hold keys back', () => {
    const defs: ShortcutDef[] = [
      { id: 'a.typing', keys: 'Mod+K', label: 'k', group: 'Run', whileTyping: true },
      { id: 'a.plain', keys: 'N', label: 'n', group: 'Predict', whileTyping: false },
    ];
    const reg = createShortcutRegistry(defs);
    const older = vi.fn(() => true);
    const newer = vi.fn(() => false);
    reg.bind('a.typing', older);
    const off = reg.bind('a.typing', newer);
    const e = key('k', { ctrlKey: true, code: 'KeyK' });
    expect(reg.dispatch(e, false)).toBe(true);
    expect(newer).toHaveBeenCalledOnce();
    expect(older).toHaveBeenCalledOnce();
    expect(e.defaultPrevented).toBe(true);
    off();

    const plain = vi.fn();
    reg.bind('a.plain', plain);
    const field = document.createElement('textarea');
    document.body.append(field);
    expect(reg.dispatch(key('n', { code: 'KeyN' }, field), false)).toBe(false);
    expect(reg.dispatch(key('k', { ctrlKey: true, code: 'KeyK' }, field), false)).toBe(true);
    expect(reg.dispatch(key('n', { code: 'KeyN' }), false)).toBe(true);
    expect(plain).toHaveBeenCalledOnce();

    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    const inDialog = document.createElement('button');
    dialog.append(inDialog);
    document.body.append(dialog);
    expect(reg.dispatch(key('n', { code: 'KeyN' }, inDialog), false)).toBe(false);
    expect(reg.dispatch(key('n', { code: 'KeyN', repeat: true }), false)).toBe(false);
    expect(() => reg.bind('nope', () => {})).toThrow(/Unknown shortcut/);
  });
});
