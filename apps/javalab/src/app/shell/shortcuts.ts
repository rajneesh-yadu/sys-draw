/**
 * Keyboard shortcuts (J21). The list is data (SHORTCUTS, checked by shortcuts.test.ts); parts of
 * the shell bind handlers to ids with `useShortcut`, and one window listener (capture phase, so
 * the editor does not swallow the keys first) dispatches. A handler returns false when it does
 * not apply right now (no trace open, button disabled); the key then goes on to the editor or
 * the browser as usual.
 */
import { createContext, useContext, useEffect, useRef } from 'react';

export type ShortcutGroup = 'Run' | 'Trace player' | 'Layout' | 'Predict' | 'Help';

export interface ShortcutDef {
  id: string;
  /** '+'-separated: modifiers (Mod = ⌘ on macOS, Ctrl elsewhere; Ctrl, Alt, Shift) then a key. */
  keys: string;
  label: string;
  group: ShortcutGroup;
  /** Also fires while typing in the editor or a field (only for modifier or function keys). */
  whileTyping: boolean;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const SHORTCUTS: readonly ShortcutDef[] = [
  { id: 'run.run', keys: 'Mod+Enter', label: 'Run', group: 'Run', whileTyping: true },
  {
    id: 'run.trace',
    keys: 'Mod+Shift+Enter',
    label: 'Trace',
    group: 'Run',
    whileTyping: true,
  },
  { id: 'run.test', keys: 'Mod+Alt+Enter', label: 'Test', group: 'Run', whileTyping: true },
  // IntelliJ's debugger keys: Java developers already know them, and F11 is the browser's.
  { id: 'player.over', keys: 'F8', label: 'Step over', group: 'Trace player', whileTyping: true },
  { id: 'player.into', keys: 'F7', label: 'Step into', group: 'Trace player', whileTyping: true },
  {
    id: 'player.out',
    keys: 'Shift+F8',
    label: 'Step out',
    group: 'Trace player',
    whileTyping: true,
  },
  {
    id: 'player.back',
    keys: 'Shift+F7',
    label: 'Step back',
    group: 'Trace player',
    whileTyping: true,
  },
  {
    id: 'player.continue',
    keys: 'F9',
    label: 'Continue to the next breakpoint',
    group: 'Trace player',
    whileTyping: true,
  },
  {
    id: 'player.reverse',
    keys: 'Shift+F9',
    label: 'Back to the previous breakpoint',
    group: 'Trace player',
    whileTyping: true,
  },
  {
    id: 'player.play',
    keys: 'Alt+P',
    label: 'Play / pause',
    group: 'Trace player',
    whileTyping: true,
  },
  {
    id: 'layout.drawer',
    keys: 'Mod+J',
    label: 'Show / hide the bottom drawer',
    group: 'Layout',
    whileTyping: true,
  },
  ...(
    [
      ['memory', 'Memory'],
      ['sequence', 'Sequence'],
      ['collections', 'Collections'],
      ['threads', 'Threads'],
      ['console', 'Console'],
      ['tests', 'Tests'],
      ['findings', 'Findings'],
    ] as const
  ).map(([tab, name], i) => ({
    id: `layout.tab.${tab}`,
    keys: `Alt+${i + 1}`,
    label: `Drawer: ${name}`,
    group: 'Layout' as const,
    whileTyping: true,
  })),
  // J22 layout shortcuts: ignored in text fields and dialogs (whileTyping: false).
  {
    id: 'layout.docks',
    keys: 'Mod+\\',
    label: 'Show / hide both side panels',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.dock.left',
    keys: 'Mod+Alt+ArrowLeft',
    label: 'Show / hide the left panel',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.dock.left.mod',
    keys: 'Mod+B',
    label: 'Show / hide the left panel (Mod+B)',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.dock.left.bracket',
    keys: '[',
    label: 'Show / hide the left panel (quick key)',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.dock.right',
    keys: 'Mod+Alt+ArrowRight',
    label: 'Show / hide the right panel',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.dock.right.mod',
    keys: 'Mod+.',
    label: 'Show / hide the right panel (Mod+.)',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.dock.right.bracket',
    keys: ']',
    label: 'Show / hide the right panel (quick key)',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.split.coding',
    keys: 'Mod+Alt+ArrowUp',
    label: 'Give Coding more room (split)',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.split.workflow',
    keys: 'Mod+Alt+ArrowDown',
    label: 'Give Workflow more room (split)',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.split.reset',
    keys: 'Mod+Alt+0',
    label: 'Restore the default Coding / Workflow split',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.tab.earlier',
    keys: 'Mod+Shift+ArrowLeft',
    label: 'Move the focused drawer tab earlier',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.tab.later',
    keys: 'Mod+Shift+ArrowRight',
    label: 'Move the focused drawer tab later',
    group: 'Layout',
    whileTyping: false,
  },
  {
    id: 'layout.search',
    keys: '/',
    label: 'Search the palette',
    group: 'Layout',
    whileTyping: false,
  },
  ...DIGITS.map((n) => ({
    id: `predict.option.${n}`,
    keys: String(n),
    label: n === 1 ? 'Choose an answer (1–9)' : `Choose answer ${n}`,
    group: 'Predict' as const,
    whileTyping: false,
  })),
  {
    id: 'predict.next',
    keys: 'N',
    label: 'Next question (or a new set)',
    group: 'Predict',
    whileTyping: false,
  },
  {
    id: 'help.shortcuts',
    keys: 'Shift+?',
    label: 'Show keyboard shortcuts',
    group: 'Help',
    whileTyping: false,
  },
];

export const isMacPlatform = (): boolean =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

interface Combo {
  mod: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

export function parseKeys(keys: string): Combo {
  const parts = keys.split('+');
  // 'Shift+?' and '/' are single keys; '+' itself is not used
  const key = parts.pop()!;
  const has = (m: string) => parts.includes(m);
  const known = ['Mod', 'Ctrl', 'Alt', 'Shift'];
  const bad = parts.find((p) => !known.includes(p));
  if (bad || key === '') throw new Error(`Bad shortcut "${keys}"`);
  return { mod: has('Mod'), ctrl: has('Ctrl'), alt: has('Alt'), shift: has('Shift'), key };
}

/** The key a KeyboardEvent stands for, independent of Alt / Shift changing `e.key`. */
function eventKey(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  if (e.key === '?') return '?';
  if (e.code === 'BracketLeft') return '[';
  if (e.code === 'BracketRight') return ']';
  if (e.code === 'Period') return '.';
  if (/^Digit[0-9]$/.test(e.code ?? '')) return e.code.slice(5);
  if (/^Key[A-Z]$/.test(e.code ?? '')) return e.code.slice(3);
  return normKey(e.key);
}

/** Single characters compare case-insensitively; named keys (Enter, F8) as written. */
const normKey = (k: string) => (k.length === 1 ? k.toUpperCase() : k);

export function matchesCombo(
  combo: Combo,
  e: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
  mac: boolean,
): boolean {
  const wantMeta = combo.mod && mac;
  const wantCtrl = combo.ctrl || (combo.mod && !mac);
  return (
    e.metaKey === wantMeta &&
    e.ctrlKey === wantCtrl &&
    e.altKey === combo.alt &&
    e.shiftKey === combo.shift &&
    eventKey(e) === normKey(combo.key)
  );
}

/** How a shortcut is written for this platform: '⌘ Enter' on a Mac, 'Ctrl+Enter' elsewhere. */
const ARROWS: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
};

export function formatKeys(keys: string, mac: boolean): string {
  const c = parseKeys(keys);
  const name = mac ? (ARROWS[c.key] ?? c.key) : c.key.replace(/^Arrow/, '');
  const mods = [
    c.mod ? (mac ? '⌘' : 'Ctrl') : '',
    c.ctrl ? 'Ctrl' : '',
    c.alt ? (mac ? '⌥' : 'Alt') : '',
    c.shift && c.key !== '?' ? (mac ? '⇧' : 'Shift') : '',
  ].filter(Boolean);
  return mac ? [...mods, name].join(' ') : [...mods, name].join('+');
}

type Handler = () => boolean | void;

export interface ShortcutRegistry {
  bind(id: string, handler: Handler): () => void;
  /** Run the newest handler bound to a shortcut matching `e`; true when one handled it. */
  dispatch(e: KeyboardEvent, mac?: boolean): boolean;
}

const typingTarget = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  return (
    el.isContentEditable ||
    el.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]') !== null
  );
};

const inModal = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && typeof el.closest === 'function' && el.closest('[aria-modal="true"]') !== null;
};

export function createShortcutRegistry(defs: readonly ShortcutDef[] = SHORTCUTS): ShortcutRegistry {
  const combos = defs.map((d) => ({ def: d, combo: parseKeys(d.keys) }));
  const handlers = new Map<string, Handler[]>();
  return {
    bind(id, handler) {
      if (!defs.some((d) => d.id === id)) throw new Error(`Unknown shortcut "${id}"`);
      handlers.set(id, [...(handlers.get(id) ?? []), handler]);
      return () =>
        handlers.set(
          id,
          (handlers.get(id) ?? []).filter((h) => h !== handler),
        );
    },
    dispatch(e, mac = isMacPlatform()) {
      if (e.defaultPrevented || e.isComposing || e.repeat) return false;
      // A modal dialog owns the keyboard (its own Escape and Tab handling). Dialogs keep the
      // focus inside them, so looking up from the target is enough (no document-wide query:
      // a 50,000-step trace puts tens of thousands of nodes on the page).
      if (inModal(e.target)) return false;
      const typing = typingTarget(e.target);
      for (const { def, combo } of combos) {
        if (typing && !def.whileTyping) continue;
        if (!matchesCombo(combo, e, mac)) continue;
        const list = handlers.get(def.id) ?? [];
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i]!() !== false) {
            e.preventDefault();
            e.stopPropagation();
            return true;
          }
        }
      }
      return false;
    },
  };
}

export const ShortcutsContext = createContext<ShortcutRegistry | null>(null);

/** Bind `handler` to a shortcut while the component is mounted (the latest handler is used). */
export function useShortcut(id: string, handler: Handler): void {
  const registry = useContext(ShortcutsContext);
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => registry?.bind(id, () => ref.current()), [registry, id]);
}

/** Bind several shortcuts at once: `{ id: handler }` (the latest handlers are used). */
export function useShortcuts(handlers: Record<string, Handler>): void {
  const registry = useContext(ShortcutsContext);
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  const ids = Object.keys(handlers).sort().join(' ');
  useEffect(() => {
    if (!registry || ids === '') return;
    const offs = ids.split(' ').map((id) => registry.bind(id, () => ref.current[id]?.() ?? false));
    return () => offs.forEach((off) => off());
  }, [registry, ids]);
}
