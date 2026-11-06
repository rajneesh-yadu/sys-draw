/** Bottom drawer: execution and review views. Each tab is filled by a later session. */
import { DRAWER_TABS, type DrawerTab } from '../prefs';

const TABS: Record<DrawerTab, { label: string; empty: string }> = {
  memory: { label: 'Memory', empty: 'Stack frames and heap objects of the current step (J08).' },
  sequence: { label: 'Sequence', empty: 'Sequence diagram generated from a trace (J11).' },
  threads: { label: 'Threads', empty: 'Thread lanes, locks and deadlocks (J13).' },
  console: { label: 'Console', empty: 'Program output up to the current step (J08, J10).' },
  tests: { label: 'Tests', empty: 'Visible and hidden JUnit results (J10, J15).' },
  findings: { label: 'Findings', empty: 'Design review: SOLID and OOP findings (J14).' },
};

export function BottomDrawer({
  open,
  tab,
  onOpen,
  onTab,
}: {
  open: boolean;
  tab: DrawerTab;
  onOpen: (open: boolean) => void;
  onTab: (tab: DrawerTab) => void;
}) {
  return (
    <section
      aria-label="Bottom drawer"
      data-testid="bottom-drawer"
      data-open={open}
      className="flex shrink-0 flex-col border-t border-slate-200 dark:border-slate-800"
    >
      <div className="flex items-center gap-1 px-2 py-1">
        <div role="tablist" aria-label="Views" className="flex gap-1">
          {DRAWER_TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={open && t === tab}
              onClick={() => {
                onTab(t);
                onOpen(true);
              }}
              className={`rounded px-2 py-0.5 text-xs ${
                open && t === tab
                  ? 'bg-slate-200 font-medium dark:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              {TABS[t].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ml-auto rounded px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900"
          aria-expanded={open}
          onClick={() => onOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      {open && (
        <div
          role="tabpanel"
          aria-label={TABS[tab].label}
          className="h-36 overflow-auto px-3 py-2 text-xs text-slate-500"
        >
          {TABS[tab].empty}
        </div>
      )}
    </section>
  );
}
