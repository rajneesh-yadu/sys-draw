/** The edits the class diagram can make to code (J07). Each becomes one undoable command. */
import type { CodeModel, RelationKind, SourceFile, Visibility } from '@/core';

export type NewTypeKind = 'class' | 'abstract' | 'interface' | 'enum' | 'record';

/** A field by name, or a method/constructor by its index in `TypeModel.methods`. */
export type MemberRef = { kind: 'field'; name: string } | { kind: 'method'; index: number };

export interface ParamSpec {
  name: string;
  type: string;
}

/** Relations you can draw; dependencies come from method bodies and are never drawn. */
export type DrawnRelationKind = Exclude<RelationKind, 'dependency'>;
export const DRAWN_RELATION_KINDS: readonly DrawnRelationKind[] = [
  'inheritance',
  'realization',
  'composition',
  'aggregation',
  'association',
];

export type DiagramEdit =
  /** New file `pkg/Name.java` with an empty public type. */
  | { op: 'add-type'; kind: NewTypeKind; name: string; pkg: string }
  | {
      op: 'add-field';
      /** FQN of the owner. */
      type: string;
      name: string;
      fieldType: string;
      /** Default private. */
      visibility?: Visibility;
      static?: boolean;
      final?: boolean;
    }
  | {
      op: 'add-method';
      type: string;
      /** The type's own name makes a constructor. */
      name: string;
      params?: ParamSpec[];
      /** Default `void`. */
      returns?: string;
      /** Default public. */
      visibility?: Visibility;
      static?: boolean;
      abstract?: boolean;
    }
  | { op: 'rename-member'; type: string; member: MemberRef; to: string }
  | { op: 'delete-member'; type: string; member: MemberRef }
  | {
      op: 'set-modifiers';
      type: string;
      member: MemberRef;
      visibility?: Visibility;
      static?: boolean;
      final?: boolean;
    }
  | {
      op: 'add-relation';
      from: string;
      to: string;
      kind: DrawnRelationKind;
      /** Field name for has-a relations (default from the target's name). */
      name?: string;
      /** Has-a with many targets: a `List<T>` field. */
      many?: boolean;
    };

export type EditResult =
  | {
      ok: true;
      label: string;
      /** Every file of the board after the edit (untouched ones keep their identity). */
      files: SourceFile[];
      changed: string[];
      created: string[];
      /** The re-parsed model that confirmed the edit. */
      model: CodeModel;
    }
  | { ok: false; reason: string };
