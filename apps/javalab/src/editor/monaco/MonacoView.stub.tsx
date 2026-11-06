/**
 * Test double for MonacoView (Monaco needs a real browser): a textarea with the same props, plus
 * data attributes exposing markers and decorations so tests can assert on them. Wired in
 * src/test/setup.ts; never used by the app.
 */
import type { MonacoViewProps } from './types';

export default function MonacoViewStub(props: MonacoViewProps) {
  return (
    <div>
      <textarea
        aria-label={`Source of ${props.path}`}
        value={props.value}
        readOnly={props.readOnly ?? false}
        data-markers={JSON.stringify(props.markers)}
        data-decorations={JSON.stringify(props.decorations)}
        data-select={props.select ? JSON.stringify(props.select.range) : undefined}
        onSelect={(e) => {
          const t = e.currentTarget;
          props.onCursor?.(t.value.slice(0, t.selectionStart).split('\n').length);
        }}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 's') {
            e.preventDefault();
            props.onSave();
          }
        }}
      />
      <button
        type="button"
        aria-label="Gutter line 1"
        onClick={() => props.onToggleBreakpoint(1)}
      />
    </div>
  );
}
