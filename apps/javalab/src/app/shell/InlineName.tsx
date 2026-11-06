/** A name that turns into a text field on double-click; Enter/blur commits, Escape cancels. */
import { useState } from 'react';
import type { DispatchResult } from '@repo/platform';
import { uiClasses } from '@repo/platform/ui';

export function InlineName({
  value,
  label,
  onRename,
  onError,
  className = '',
}: {
  value: string;
  /** Accessible name of the text field, e.g. "Board name". */
  label: string;
  onRename: (name: string) => DispatchResult;
  onError: (message: string) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <span
        className={className}
        onDoubleClick={() => setDraft(value)}
        title="Double-click to rename"
      >
        {value}
      </span>
    );
  }
  const commit = () => {
    const r = onRename(draft);
    if (!r.ok) onError(r.reason);
    setDraft(null);
  };
  return (
    <input
      aria-label={label}
      autoFocus
      className={`${uiClasses.field} w-32`}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setDraft(null);
      }}
      onClick={(e) => e.stopPropagation()}
    />
  );
}
