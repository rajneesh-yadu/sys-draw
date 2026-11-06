/**
 * The diagram's edit dialogs (J07): add a type, add a field / method / relationship to a type,
 * and edit or delete a member. They only build `DiagramEdit`s; `onEdit` (the app) turns each one
 * into code and answers ok or a reason, which is shown here.
 */
import { useId, useState, type ReactNode } from 'react';
import { Dialog, uiClasses } from '@repo/platform/ui';
import type { CodeModel, TypeModel, Visibility } from '@/core';
import type { DiagramEdit, DrawnRelationKind, NewTypeKind } from '@/model';
import {
  memberRefOf,
  parseParams,
  RELATION_CHOICES,
  suggestRelation,
  VISIBILITY_OPTIONS,
  type EditOutcome,
} from './edit-forms';

export type MemberTab = 'field' | 'method' | 'relation';

export type DialogState =
  | { kind: 'add-type'; pkg: string }
  | { kind: 'add-member'; fqn: string; tab: MemberTab; to?: string | undefined }
  | { kind: 'edit-member'; fqn: string; memberId: string };

interface Props {
  state: DialogState;
  model: CodeModel;
  onEdit(edit: DiagramEdit): EditOutcome;
  onClose(): void;
}

export function EditDialog({ state, model, onEdit, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  /** Apply edits in order; stop at the first refusal and show why. */
  const run = (edits: DiagramEdit[]) => {
    for (const e of edits) {
      const r = onEdit(e);
      if (!r.ok) {
        setError(r.reason);
        return;
      }
    }
    onClose();
  };
  const common = { model, run, error, setError };
  if (state.kind === 'add-type') {
    return (
      <Dialog title="Add a type" onClose={onClose} testId="diagram-dialog">
        <AddTypeForm {...common} pkg={state.pkg} onCancel={onClose} />
      </Dialog>
    );
  }
  const type = model.types.find((t) => t.fqn === state.fqn);
  if (!type) return null;
  if (state.kind === 'add-member') {
    return (
      <Dialog title={`Add to ${type.name}`} onClose={onClose} testId="diagram-dialog">
        <AddMemberForm {...common} type={type} tab={state.tab} to={state.to} onCancel={onClose} />
      </Dialog>
    );
  }
  return (
    <Dialog title={`Edit ${type.name} member`} onClose={onClose} testId="diagram-dialog">
      <EditMemberForm {...common} type={type} memberId={state.memberId} onCancel={onClose} />
    </Dialog>
  );
}

interface FormProps {
  model: CodeModel;
  run(edits: DiagramEdit[]): void;
  error: string | null;
  setError(e: string | null): void;
  onCancel(): void;
}

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs text-slate-600 dark:text-slate-300">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange(v: boolean): void;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-center gap-1 text-xs ${disabled ? 'opacity-50' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

function VisibilitySelect({
  value,
  onChange,
  disabled,
}: {
  value: Visibility;
  onChange(v: Visibility): void;
  disabled?: boolean;
}) {
  return (
    <Field label="Visibility">
      {(id) => (
        <select
          id={id}
          className={uiClasses.field}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as Visibility)}
        >
          {VISIBILITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function Footer({
  error,
  submit,
  onCancel,
  extra,
}: {
  error: string | null;
  submit: string;
  onCancel(): void;
  extra?: ReactNode;
}) {
  return (
    <>
      {error && (
        <p role="alert" className={`text-xs ${uiClasses.badText}`}>
          {error}
        </p>
      )}
      <div className="flex items-center gap-2 pt-1">
        {extra}
        <span className="ml-auto" />
        <button type="button" className={uiClasses.button} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={uiClasses.primary}>
          {submit}
        </button>
      </div>
    </>
  );
}

const TYPE_KINDS: { value: NewTypeKind; label: string }[] = [
  { value: 'class', label: 'Class' },
  { value: 'abstract', label: 'Abstract class' },
  { value: 'interface', label: 'Interface' },
  { value: 'enum', label: 'Enum' },
  { value: 'record', label: 'Record' },
];

function AddTypeForm({
  model,
  run,
  error,
  onCancel,
  pkg: initialPkg,
}: FormProps & { pkg: string }) {
  const [kind, setKind] = useState<NewTypeKind>('class');
  const [name, setName] = useState('');
  const [pkg, setPkg] = useState(initialPkg);
  const listId = useId();
  const packages = [...new Set(model.types.map((t) => t.pkg).filter(Boolean))].sort();
  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run([{ op: 'add-type', kind, name, pkg }]);
      }}
    >
      <Field label="Kind">
        {(id) => (
          <select
            id={id}
            className={uiClasses.field}
            value={kind}
            onChange={(e) => setKind(e.target.value as NewTypeKind)}
          >
            {TYPE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Name">
        {(id) => (
          <input
            id={id}
            className={uiClasses.field}
            value={name}
            placeholder="ParkingFloor"
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <Field label="Package">
        {(id) => (
          <>
            <input
              id={id}
              list={listId}
              className={uiClasses.field}
              value={pkg}
              placeholder="(default package)"
              onChange={(e) => setPkg(e.target.value)}
            />
            <datalist id={listId}>
              {packages.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Footer error={error} submit="Add type" onCancel={onCancel} />
    </form>
  );
}

const TABS: { value: MemberTab; label: string }[] = [
  { value: 'field', label: 'Field' },
  { value: 'method', label: 'Method' },
  { value: 'relation', label: 'Relationship' },
];

function AddMemberForm(
  props: FormProps & { type: TypeModel; tab: MemberTab; to: string | undefined },
) {
  const [tab, setTab] = useState<MemberTab>(props.tab);
  return (
    <div className="flex flex-col">
      <div role="tablist" aria-label="What to add" className="flex gap-1 px-4 pt-3">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            className={tab === t.value ? uiClasses.primary : uiClasses.button}
            onClick={() => {
              props.setError(null);
              setTab(t.value);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'field' && <AddFieldForm {...props} />}
      {tab === 'method' && <AddMethodForm {...props} />}
      {tab === 'relation' && <AddRelationForm {...props} />}
    </div>
  );
}

function AddFieldForm({ type, run, error, onCancel }: FormProps & { type: TypeModel }) {
  const [name, setName] = useState('');
  const [fieldType, setFieldType] = useState('String');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [isStatic, setStatic] = useState(false);
  const [isFinal, setFinal] = useState(false);
  const iface = type.kind === 'interface';
  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run([
          {
            op: 'add-field',
            type: type.fqn,
            name,
            fieldType,
            visibility,
            static: isStatic,
            final: isFinal,
          },
        ]);
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Field name">
          {(id) => (
            <input
              id={id}
              className={uiClasses.field}
              value={name}
              placeholder="spots"
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Type">
          {(id) => (
            <input
              id={id}
              className={`${uiClasses.field} font-mono`}
              value={fieldType}
              placeholder="List<ParkingSpot>"
              onChange={(e) => setFieldType(e.target.value)}
            />
          )}
        </Field>
      </div>
      {iface ? (
        <p className="text-xs text-slate-500">
          Interface fields are public static final constants.
        </p>
      ) : (
        <div className="flex items-end gap-3">
          <VisibilitySelect value={visibility} onChange={setVisibility} />
          <Check label="static" checked={isStatic} onChange={setStatic} />
          <Check label="final" checked={isFinal} onChange={setFinal} />
        </div>
      )}
      {type.kind === 'record' && (
        <p className="text-xs text-slate-500">
          A record's instance fields are its components: this adds one to the header.
        </p>
      )}
      <Footer error={error} submit="Add field" onCancel={onCancel} />
    </form>
  );
}

function AddMethodForm({ type, run, error, setError, onCancel }: FormProps & { type: TypeModel }) {
  const iface = type.kind === 'interface';
  const [name, setName] = useState('');
  const [params, setParams] = useState('');
  const [returns, setReturns] = useState('void');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [isStatic, setStatic] = useState(false);
  const [isAbstract, setAbstract] = useState(iface);
  const ctor = name.trim() === type.name;
  const canAbstract = iface || type.modifiers.includes('abstract');
  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const ps = parseParams(params);
        if (typeof ps === 'string') {
          setError(ps);
          return;
        }
        run([
          {
            op: 'add-method',
            type: type.fqn,
            name,
            params: ps,
            returns,
            visibility,
            static: isStatic,
            abstract: isAbstract && !isStatic,
          },
        ]);
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Method name">
          {(id) => (
            <input
              id={id}
              className={uiClasses.field}
              value={name}
              placeholder={`park (or ${type.name} for a constructor)`}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Returns">
          {(id) => (
            <input
              id={id}
              className={`${uiClasses.field} font-mono`}
              value={ctor ? '' : returns}
              disabled={ctor}
              placeholder={ctor ? '(constructor)' : 'void'}
              onChange={(e) => setReturns(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Parameters">
        {(id) => (
          <input
            id={id}
            className={`${uiClasses.field} font-mono`}
            value={params}
            placeholder="Vehicle vehicle, int hours"
            onChange={(e) => setParams(e.target.value)}
          />
        )}
      </Field>
      <div className="flex items-end gap-3">
        <VisibilitySelect value={visibility} onChange={setVisibility} />
        <Check label="static" checked={isStatic} onChange={setStatic} disabled={ctor} />
        <Check
          label="abstract"
          checked={isAbstract}
          onChange={setAbstract}
          disabled={ctor || !canAbstract}
        />
      </div>
      <Footer error={error} submit={ctor ? 'Add constructor' : 'Add method'} onCancel={onCancel} />
    </form>
  );
}

function AddRelationForm({
  model,
  type,
  to: initialTo,
  run,
  error,
  onCancel,
}: FormProps & { type: TypeModel; to: string | undefined }) {
  const targets = [...model.types].sort((a, b) => a.name.localeCompare(b.name));
  const first = targets.find((t) => t.fqn !== type.fqn) ?? targets[0];
  const [to, setTo] = useState(initialTo ?? first?.fqn ?? '');
  const target = model.types.find((t) => t.fqn === to);
  const [kind, setKind] = useState<DrawnRelationKind>(() =>
    target ? suggestRelation(type, target) : 'association',
  );
  const [many, setMany] = useState(false);
  const [name, setName] = useState('');
  const choice = RELATION_CHOICES.find((c) => c.kind === kind)!;
  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run([
          {
            op: 'add-relation',
            from: type.fqn,
            to,
            kind,
            ...(choice.hasA ? { many, ...(name.trim() ? { name } : {}) } : {}),
          },
        ]);
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Relationship">
          {(id) => (
            <select
              id={id}
              className={uiClasses.field}
              value={kind}
              onChange={(e) => setKind(e.target.value as DrawnRelationKind)}
            >
              {RELATION_CHOICES.map((c) => (
                <option key={c.kind} value={c.kind}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="To">
          {(id) => (
            <select
              id={id}
              className={uiClasses.field}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                const t = model.types.find((x) => x.fqn === e.target.value);
                if (t) setKind(suggestRelation(type, t));
              }}
            >
              {targets.map((t) => (
                <option key={t.fqn} value={t.fqn}>
                  {t.name}
                  {t.pkg ? ` (${t.pkg})` : ''}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {choice.hasA && (
        <div className="flex items-end gap-3">
          <Field label="Field name (optional)">
            {(id) => (
              <input
                id={id}
                className={uiClasses.field}
                value={name}
                placeholder="from the type's name"
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <Check label="many (List)" checked={many} onChange={setMany} />
        </div>
      )}
      <p className="text-xs text-slate-500">
        {kind === 'inheritance' || kind === 'realization'
          ? `${type.name} gets the clause, plus stubs for the abstract methods it must implement.`
          : kind === 'composition'
            ? `${type.name} creates and owns it: a field initialised with new.`
            : kind === 'aggregation'
              ? `${type.name} is given it: a field and a ${many ? 'add…' : 'set…'} method.`
              : `${type.name} keeps a reference: a plain field.`}
      </p>
      <Footer error={error} submit="Add relationship" onCancel={onCancel} />
    </form>
  );
}

function EditMemberForm({
  type,
  memberId,
  run,
  error,
  onCancel,
}: FormProps & { type: TypeModel; memberId: string }) {
  const ref = memberRefOf(memberId);
  const field = ref?.kind === 'field' ? type.fields.find((f) => f.name === ref.name) : undefined;
  const method = ref?.kind === 'method' ? type.methods[ref.index] : undefined;
  const member = field ?? method;
  const ctor = method?.returns === '';
  const [name, setName] = useState(member?.name ?? '');
  const [visibility, setVisibility] = useState<Visibility>(member?.visibility ?? 'private');
  const [isStatic, setStatic] = useState(member?.static ?? false);
  const [isFinal, setFinal] = useState(field?.final ?? false);
  if (!ref || !member) return <p className="p-4 text-xs">This member no longer exists.</p>;
  const fixed = type.kind === 'interface';
  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const edits: DiagramEdit[] = [];
        const to = name.trim();
        if (to !== member.name)
          edits.push({ op: 'rename-member', type: type.fqn, member: ref, to });
        const after = ref.kind === 'field' ? { kind: 'field' as const, name: to } : ref;
        if (
          visibility !== member.visibility ||
          isStatic !== member.static ||
          (field && isFinal !== field.final)
        ) {
          edits.push({
            op: 'set-modifiers',
            type: type.fqn,
            member: after,
            visibility,
            static: isStatic,
            ...(field ? { final: isFinal } : {}),
          });
        }
        run(edits);
      }}
    >
      <Field label="Name">
        {(id) => (
          <input
            id={id}
            className={uiClasses.field}
            value={name}
            disabled={ctor}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <div className="flex items-end gap-3">
        <VisibilitySelect value={visibility} onChange={setVisibility} disabled={fixed} />
        <Check label="static" checked={isStatic} onChange={setStatic} disabled={fixed || ctor} />
        {field && <Check label="final" checked={isFinal} onChange={setFinal} disabled={fixed} />}
      </div>
      {fixed && (
        <p className="text-xs text-slate-500">
          Interface member modifiers are changed in the code.
        </p>
      )}
      <Footer
        error={error}
        submit="Save"
        onCancel={onCancel}
        extra={
          <button
            type="button"
            className={`${uiClasses.button} text-red-700 dark:text-red-400`}
            onClick={() => run([{ op: 'delete-member', type: type.fqn, member: ref }])}
          >
            Delete {ctor ? 'constructor' : ref.kind === 'field' ? 'field' : 'method'}
          </button>
        }
      />
    </form>
  );
}
