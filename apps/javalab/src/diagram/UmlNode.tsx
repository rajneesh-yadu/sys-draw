/**
 * A UML class box: «stereotype», name, fields and methods with visibility symbols. When the
 * diagram is editable (J07) it also has an add (+) button, an edit button per member, and a
 * handle on the right to drag a relationship to another box.
 */
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { Range } from '@/core';
import { BADGE_CLASSES, TONE_CLASSES, type BadgeSeverity, type OverlayTone } from './overlay';
import { BOX_MAX_WIDTH, BOX_MIN_WIDTH, headerRange, type UmlBox, type UmlMember } from './uml';

export interface UmlNodeData extends Record<string, unknown> {
  box: UmlBox;
  collapsed: boolean;
  /** 'type' = the code cursor is in this type; a member id = in that member. */
  highlight: 'type' | string | undefined;
  onReveal(file: string, range: Range): void;
  onToggleCollapsed(fqn: string): void;
  /** Diagram edits are on (J07). */
  editable: boolean;
  /** A relationship is being dragged: the whole box becomes a drop target. */
  connecting: boolean;
  onAdd(fqn: string): void;
  onEditMember(fqn: string, memberId: string): void;
  /** Pattern overlay (J14): this box's role, or null when an overlay is on but it has none. */
  role?: { role: string; tone: OverlayTone } | null | undefined;
  /** Design-review findings on this type (J14). */
  badge?: { count: number; severity: BadgeSeverity } | undefined;
}
export type UmlFlowNode = Node<UmlNodeData, 'uml'>;

/** Invisible: lines float between box borders, but React Flow wants a handle on each end. */
const HIDDEN_HANDLE = '!pointer-events-none !h-px !w-px !min-h-0 !min-w-0 !border-0 !opacity-0';

/** Shown while a relationship drag is in progress: covers the box so a drop anywhere connects. */
const DROP_HANDLE =
  '!left-0 !top-0 !h-full !w-full !min-h-0 !min-w-0 !translate-x-0 !translate-y-0 !transform-none !rounded-xl !border-2 !border-dashed !border-[var(--accent)] !bg-[var(--accent-tint)]/50';
const DRAW_HANDLE =
  '!h-3 !w-3 !border-2 !border-[var(--bg-elevated)] !bg-[var(--accent)] opacity-0 transition-opacity group-hover/box:opacity-100 focus:opacity-100';

function Row({
  m,
  file,
  active,
  onReveal,
  onEdit,
}: {
  m: UmlMember;
  file: string;
  active: boolean;
  onReveal: UmlNodeData['onReveal'];
  onEdit: ((memberId: string) => void) | undefined;
}) {
  const label = `${m.visibility} ${m.kind}${m.static ? ' static' : ''}${m.abstract ? ' abstract' : ''} ${m.text}`;
  return (
    <li className="group/row relative">
      <button
        type="button"
        title={label}
        data-testid={`uml-member-${m.id}`}
        data-active={active || undefined}
        onClick={(e) => {
          e.stopPropagation();
          onReveal(file, m.range);
        }}
        className={`flex w-full gap-1 truncate px-2.5 text-left leading-[18px] hover:bg-[var(--bg-surface)] cursor-pointer ${
          active ? 'bg-[var(--status-warn-bg)] font-medium text-[var(--text-primary)]' : ''
        }`}
      >
        <span aria-hidden className="w-2.5 shrink-0 text-[var(--text-muted)]">
          {m.symbol}
        </span>
        <span
          className={`truncate ${m.static ? 'underline' : ''} ${m.abstract ? 'italic' : ''}`}
          data-static={m.static || undefined}
          data-abstract={m.abstract || undefined}
        >
          {m.text}
        </span>
      </button>
      {onEdit && (
        <button
          type="button"
          aria-label={`Edit ${m.text}`}
          data-testid={`uml-edit-${m.id}`}
          onClick={(e) => {
            e.stopPropagation();
            onEdit(m.id);
          }}
          className="nodrag absolute right-0.5 top-0 rounded px-1 font-sans leading-[17px] text-slate-500 dark:text-slate-400 opacity-0 hover:bg-slate-200 hover:text-slate-700 focus:opacity-100 group-hover/row:opacity-100 dark:hover:bg-slate-700 dark:hover:text-slate-200"
        >
          ✎
        </button>
      )}
    </li>
  );
}

function Section({
  members,
  box,
  highlight,
  onReveal,
  onEdit,
  name,
}: {
  members: UmlMember[];
  box: UmlBox;
  highlight: UmlNodeData['highlight'];
  onReveal: UmlNodeData['onReveal'];
  onEdit: ((memberId: string) => void) | undefined;
  name: string;
}) {
  return (
    <ul
      aria-label={`${box.name} ${name}`}
      className="min-h-[25px] border-t border-[var(--border-hairline)] py-1"
    >
      {members.map((m) => (
        <Row
          key={m.id}
          m={m}
          file={box.file}
          active={highlight === m.id}
          onReveal={onReveal}
          onEdit={onEdit}
        />
      ))}
    </ul>
  );
}

function UmlNodeView({ data, selected }: NodeProps<UmlFlowNode>) {
  const {
    box,
    collapsed,
    highlight,
    onReveal,
    onToggleCollapsed,
    editable,
    connecting,
    role,
    badge,
  } = data;
  const lit = highlight !== undefined;
  const tone = role ? TONE_CLASSES[role.tone] : undefined;
  const onEdit = editable ? (memberId: string) => data.onEditMember(box.fqn, memberId) : undefined;
  return (
    <div
      data-testid={`uml-box-${box.fqn}`}
      data-kind={box.kind}
      data-highlight={lit || undefined}
      data-role={role?.role}
      style={{ minWidth: BOX_MIN_WIDTH, maxWidth: BOX_MAX_WIDTH }}
      className={`group/box relative rounded-xl border bg-[var(--bg-elevated)] font-mono text-[11px] text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-[box-shadow,border-color] duration-150 ${
        lit
          ? 'border-[var(--status-warn)] ring-2 ring-[var(--status-warn)]/40'
          : tone
            ? tone.box
            : selected
              ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35'
              : 'border-[var(--border-strong)]'
      } ${role === null ? 'opacity-50' : ''}`}
    >
      {role && tone && (
        <span
          data-testid="uml-role"
          className={`pointer-events-none absolute -top-2.5 left-2 z-10 rounded px-1.5 font-sans text-[10px] leading-4 shadow-sm ${tone.chip}`}
        >
          {role.role}
        </span>
      )}
      {badge && (
        <span
          data-testid="uml-badge"
          data-severity={badge.severity}
          title={`${badge.count} design finding${badge.count === 1 ? '' : 's'} (see Findings)`}
          className={`pointer-events-none absolute -right-2 -top-2 z-10 min-w-4 rounded-full px-1 text-center font-sans text-[10px] font-semibold leading-4 shadow-sm ${BADGE_CLASSES[badge.severity]}`}
        >
          {badge.count}
        </span>
      )}
      <Handle
        type="target"
        position={Position.Top}
        className={HIDDEN_HANDLE}
        isConnectable={false}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className={HIDDEN_HANDLE}
        isConnectable={false}
      />
      {editable && (
        <Handle
          type="source"
          id="draw"
          position={Position.Right}
          className={DRAW_HANDLE}
          title={`Drag to another box to draw a relationship from ${box.name}`}
        />
      )}
      {editable && connecting && (
        <Handle type="target" id="drop" position={Position.Top} className={DROP_HANDLE} />
      )}
      <div
        className={`relative flex flex-col items-center px-6 py-2 ${
          box.kind === 'interface'
            ? 'bg-[var(--accent-tint)]'
            : 'bg-[var(--bg-surface)]'
        } rounded-t-[11px]`}
      >
        {box.stereotype && (
          <span data-testid="uml-stereotype" className="text-[10px] leading-[13px] text-[var(--text-muted)]">
            «{box.stereotype}»
          </span>
        )}
        <button
          type="button"
          title={`${box.fqn} (${box.file})`}
          onClick={(e) => {
            e.stopPropagation();
            onReveal(box.file, headerRange(box.range));
          }}
          className={`max-w-full truncate font-sans text-xs font-semibold leading-5 hover:underline ${
            box.italicName ? 'italic' : ''
          }`}
          data-testid="uml-name"
        >
          {box.name}
          {box.typeParams.length > 0 && (
            <span className="font-normal text-slate-500">{`<${box.typeParams.join(', ')}>`}</span>
          )}
        </button>
        {editable && (
          <button
            type="button"
            aria-label={`Add to ${box.name}`}
            title="Add a field, method or relationship"
            onClick={(e) => {
              e.stopPropagation();
              data.onAdd(box.fqn);
            }}
            className="nodrag absolute left-1 top-1 rounded px-1 text-slate-500 dark:text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            +
          </button>
        )}
        <button
          type="button"
          aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${box.name}`}
          aria-expanded={!collapsed}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapsed(box.fqn);
          }}
          className="nodrag absolute right-1 top-1 rounded px-1 text-slate-500 dark:text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
        >
          {collapsed ? '▸' : '▾'}
        </button>
      </div>
      {!collapsed && (
        <>
          <Section
            members={box.fields}
            box={box}
            highlight={highlight}
            onReveal={onReveal}
            onEdit={onEdit}
            name="fields"
          />
          <Section
            members={box.methods}
            box={box}
            highlight={highlight}
            onReveal={onReveal}
            onEdit={onEdit}
            name="methods"
          />
        </>
      )}
    </div>
  );
}

export const UmlNode = memo(UmlNodeView);

export interface PackageNodeData extends Record<string, unknown> {
  pkg: string;
}
export type PackageFlowNode = Node<PackageNodeData, 'package'>;

/** A dashed frame behind the boxes of one package (UML package, tab label on top). */
function PackageNodeView({ data, width, height }: NodeProps<PackageFlowNode>) {
  return (
    <div
      data-testid={`uml-package-${data.pkg}`}
      style={{ width, height }}
      className="pointer-events-none rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/45"
    >
      <span className="absolute -top-px left-2.5 -translate-y-full rounded-t-md border border-b-0 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
        {data.pkg}
      </span>
    </div>
  );
}
export const PackageNode = memo(PackageNodeView);
