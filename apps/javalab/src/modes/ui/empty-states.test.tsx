/** J21 empty states of the mode pickers: a search with no match, a bank with no questions. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { modeRegistry } from '../registry';
import { ModePicker } from './ModePicker';
import { PracticeSetPicker } from './PracticeSetPicker';

describe('empty states (J21)', () => {
  it('a picker search with no match says so and can be cleared', () => {
    render(
      <ModePicker
        mode={modeRegistry.require('predict')}
        items={[
          { kind: 'quiz', id: 'quiz.a', title: 'HashMap null keys', subtitle: 'Collections' },
        ]}
        done={new Set()}
        onPick={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), {
      target: { value: 'treemap' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Nothing matches “treemap”.');
    fireEvent.click(screen.getByRole('button', { name: 'Clear the search' }));
    expect(screen.getByRole('button', { name: /HashMap null keys/ })).toBeInTheDocument();
  });

  it('a practice set picker without questions explains why', () => {
    render(
      <PracticeSetPicker
        topics={[{ topic: 'all', label: 'All topics', count: 0 }]}
        onStart={vi.fn()}
      />,
    );
    expect(screen.getByText(/No questions yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
