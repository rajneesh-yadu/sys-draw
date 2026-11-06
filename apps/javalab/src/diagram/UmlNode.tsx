/** A UML class box: «stereotype», name, fields and methods with visibility symbols. */
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { Range } from '@/core';
import { BOX_MAX_WIDTH, BOX_MIN_WIDTH, headerRange, type UmlBox, type UmlMember } from './uml';

export interface UmlNodeData extends Record<string, unknown> {
  box: UmlBox;
  collapsed: boolean;
  /** 'type' = the code cursor is in this type; a member id = in that member. */
  highlight: 'type' | string | undefined;
  onReveal(file: string, range: Range): void;
  onToggleCollapsed(fqn: string): void;
}
export type UmlFlowNode = Node<UmlNodeData, 'uml'>;

/** Invisible: lines float between box borders, but React Flow wants a handle on each end. */
const HIDDEN_HANDLE = '!pointer-events-none !h-px !w-px !min-h-0 !min-w-0 !border-0 !opacity-0';

function Row({
  m,
  file,
  active,
  onReveal,
}: {
  m: UmlMember;
  file: string;
  active: boolean;
  onReveal: UmlNodeData['onReveal'];
}) {
  const label = `${m.visibility} ${m.kind}${m.static ? ' static' : ''}${m.abstract ? ' abstract' : ''} ${m.text}`;
  return (
    <li>
      <button
        type="button"
        title={label}
        data-testid={`uml-member-${m.id}`}
        data-active={active || undefined}
        onClick={(e) => {
          e.stopPropagation();
          onReveal(file, m.range);
        }}
        className={`flex w-full gap-1 truncate px-2 text-left leading-[17px] hover:bg-slate-100 dark:hover:bg-slate-800 ${
          active ? 'bg-amber-100 dark:bg-amber-900/50' : ''
        }`}
      >
        <span aria-hidden className="w-2.5 shrink-0 text-slate-400">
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
    </li>
  );
}

function Section({
  members,
  box,
  highlight,
  onReveal,
  name,
}: {
  members: UmlMember[];
  box: UmlBox;
  highlight: UmlNodeData['highlight'];
  onReveal: UmlNodeData['onReveal'];
  name: string;
}) {
  return (
    <ul
      aria-label={`${box.name} ${name}`}
      className="min-h-[25px] border-t border-slate-300 py-1 dark:border-slate-600"
    >
      {members.map((m) => (
        <Row key={m.id} m={m} file={box.file} active={highlight === m.id} onReveal={onReveal} />
      ))}
    </ul>
  );
}

function UmlNodeView({ data, selected }: NodeProps<UmlFlowNode>) {
  const { box, collapsed, highlight, onReveal, onToggleCollapsed } = data;
  const lit = highlight !== undefined;
  return (
    <div
      data-testid={`uml-box-${box.fqn}`}
      data-kind={box.kind}
      data-highlight={lit || undefined}
      style={{ minWidth: BOX_MIN_WIDTH, maxWidth: BOX_MAX_WIDTH }}
      className={`rounded border bg-white font-mono text-[11px] text-slate-800 shadow-sm dark:bg-slate-900 dark:text-slate-100 ${
        lit
          ? 'border-amber-500 ring-2 ring-amber-300 dark:ring-amber-700'
          : selected
            ? 'border-indigo-500 ring-2 ring-indigo-300 dark:ring-indigo-700'
            : 'border-slate-400 dark:border-slate-600'
      }`}
    >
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
      <div
        className={`relative flex flex-col items-center px-6 py-1.5 ${
          box.kind === 'interface'
            ? 'bg-sky-50 dark:bg-sky-950/40'
            : 'bg-slate-50 dark:bg-slate-800/60'
        } rounded-t`}
      >
        {box.stereotype && (
          <span data-testid="uml-stereotype" className="text-[10px] leading-[13px] text-slate-500">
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
        <button
          type="button"
          aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${box.name}`}
          aria-expanded={!collapsed}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapsed(box.fqn);
          }}
          className="nodrag absolute right-1 top-1 rounded px-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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
            name="fields"
          />
          <Section
            members={box.methods}
            box={box}
            highlight={highlight}
            onReveal={onReveal}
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
      className="pointer-events-none rounded-md border border-dashed border-slate-400 bg-slate-100/40 dark:border-slate-600 dark:bg-slate-800/20"
    >
      <span className="absolute -top-px left-2 -translate-y-full rounded-t border border-b-0 border-dashed border-slate-400 bg-slate-100 px-2 font-mono text-[10px] text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {data.pkg}
      </span>
    </div>
  );
}
export const PackageNode = memo(PackageNodeView);
