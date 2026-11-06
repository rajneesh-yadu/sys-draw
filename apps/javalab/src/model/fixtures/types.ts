/** Shape of a parser fixture (J05). Relations are `kind from -> to [label multiplicity]`, sorted. */
import type { SourceFile } from '@/core';

export interface ModelFixture {
  name: string;
  files: SourceFile[];
  /** Per type FQN: a partial summary checked key by key (see model.test.ts). */
  types: Record<string, TypeExpectation>;
  relations: string[];
  /** `file:line:col message`, in order. Empty when omitted. */
  diagnostics?: string[];
}

export interface TypeExpectation {
  kind: string;
  extends?: string;
  implements?: string[];
  permits?: string[];
  modifiers?: string[];
  typeParams?: string[];
  /** `-final name: Type` with UML visibility (+ - # ~) then static/final. */
  fields?: string[];
  /** `+park(v: Vehicle): Ticket`; constructors `+ParkingLot(fee: FeeStrategy)`; prefixes static/abstract/@Override. */
  methods?: string[];
  /** method name → calls (exact, in order). */
  calls?: Record<string, string[]>;
  instantiates?: Record<string, string[]>;
}

export const java = (path: string, ...lines: string[]): SourceFile => ({
  path,
  content: `${lines.join('\n')}\n`,
});
