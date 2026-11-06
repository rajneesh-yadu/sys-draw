import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { STORAGE_SCOPE } from '@/core';
import { mount } from './mount';

let dbCount = 0;

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

async function start(dbName: string, path = '/javalab') {
  window.history.replaceState(null, '', path);
  const el = document.createElement('div');
  document.body.append(el);
  const adapter = createDexieAdapter(dbName, { scope: STORAGE_SCOPE });
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, { adapter, delayMs: 5 });
  });
  return {
    adapter,
    stop: () => {
      act(() => unmount());
      el.remove();
    },
  };
}

const tabs = () => screen.getByTestId('board-tabs').querySelectorAll('[role="tab"]');

describe('JavaLab at /javalab', () => {
  it('palette lists registry entries with search and a filter', async () => {
    const { stop } = await start(`palette-${dbCount++}`);
    const tablist = screen.getByRole('tablist', { name: 'Palette sections' });
    const clickTab = (label: string) =>
      fireEvent.click(
        [...tablist.querySelectorAll('[role="tab"]')].find((t) => t.textContent === label)!,
      );
    clickTab('Lessons');
    const panel = screen.getByRole('tabpanel', { name: 'Lessons' });
    expect(panel.textContent).toContain('Pass-by-value');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), {
      target: { value: 'no such lesson' },
    });
    expect(panel.textContent).toContain('Nothing matches.');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: '' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Track' }), { target: { value: 'oop' } });
    expect(panel.textContent).not.toContain('Pass-by-value');

    clickTab('Patterns');
    expect(screen.getByRole('tabpanel', { name: 'Patterns' }).textContent).toContain('Strategy');
    clickTab('LLD');
    expect(screen.getByRole('tabpanel', { name: 'LLD' }).textContent).toContain(
      'Design a parking lot',
    );
    clickTab('Sandbox'); // prefs persist: leave the default section for later tests
    stop();
  });

  it('shows the shell: projects, palette, code | diagram, inspector, bottom drawer', async () => {
    const app = await start(`test-mount-${++dbCount}`);
    expect(screen.getByTestId('javalab-shell')).toBeInTheDocument();
    for (const id of [
      'projects-panel',
      'palette',
      'code-pane',
      'diagram-pane',
      'inspector',
      'bottom-drawer',
    ]) {
      expect(screen.getByTestId(id)).toBeInTheDocument();
    }
    const palette = screen.getByRole('tablist', { name: 'Palette sections' });
    expect([...palette.querySelectorAll('[role="tab"]')].map((t) => t.textContent)).toEqual([
      'Lessons',
      'Patterns',
      'LLD',
      'Sandbox',
    ]);
    const views = screen.getByRole('tablist', { name: 'Views' });
    expect([...views.querySelectorAll('[role="tab"]')].map((t) => t.textContent)).toEqual([
      'Memory',
      'Sequence',
      'Collections',
      'Threads',
      'Console',
      'Tests',
      'Findings',
    ]);
    expect((screen.getByLabelText('Source of Main.java') as HTMLTextAreaElement).value).toContain(
      'Hello, JavaLab!',
    );
    // The address bar follows the active board.
    expect(window.location.pathname).toMatch(/^\/javalab\/board\/board_/);
    app.stop();
  });

  it('creates and saves code boards in its own scope of the shared database', async () => {
    const db = `test-mount-${++dbCount}`;
    const app = await start(db);
    fireEvent.click(screen.getByRole('button', { name: 'New sandbox board' }));
    expect(tabs()).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Source of Main.java'), {
      target: { value: 'class Lot {}' },
    });
    await waitFor(() =>
      expect(screen.getByTestId('save-status')).toHaveAttribute('data-state', 'saved'),
    );
    const boardUrl = window.location.pathname;
    app.stop();

    const stored = await app.adapter.read();
    expect(stored?.boards.map((b) => (b.board as { kind: string }).kind)).toEqual(['code', 'code']);
    // SysDraw's (unscoped) workspace in the same database does not see JavaLab's boards.
    const sysdraw = createDexieAdapter(db);
    expect(await sysdraw.read()).toBeNull();
    sysdraw.db.close();

    // Reload on the first board's URL: both boards are back, the edit was kept on board 2.
    const first = stored!.boards.find((b) => !boardUrl.endsWith(b.id))!;
    const again = await start(db, `/javalab/board/${first.id}`);
    expect(tabs()).toHaveLength(2);
    expect(screen.getByRole('tab', { selected: true, name: /Board 1/ })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Board 2'));
    expect(screen.getByLabelText('Source of Main.java')).toHaveValue('class Lot {}');
    again.stop();
  });
});
