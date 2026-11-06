/**
 * Extension contract (ARCHITECTURE.md): one `define*` helper per entry kind. Each validates with Zod
 * when the file is imported, throws a readable error naming the entry, and returns a frozen entry
 * that auto-discovery recognises.
 */
import type { z } from 'zod';
import { createRegistryKit, RegistryEntryError } from '@repo/platform';
import { ComponentDefinitionSchema, ProtocolDefinitionSchema } from '@/core';
import {
  LessonDefinitionSchema,
  ProviderDefinitionSchema,
  RegistryProblemSchema,
  RuleDefinitionSchema,
} from './schemas';

export const REGISTRY_KINDS = [
  'component',
  'protocol',
  'provider',
  'problem',
  'rule',
  'lesson',
] as const;
export type RegistryKind = (typeof REGISTRY_KINDS)[number];

const SCHEMAS = {
  component: ComponentDefinitionSchema,
  protocol: ProtocolDefinitionSchema,
  provider: ProviderDefinitionSchema,
  problem: RegistryProblemSchema,
  rule: RuleDefinitionSchema,
  lesson: LessonDefinitionSchema,
} as const;

/** Output type of each kind's entries. */
export type EntryByKind = { [K in RegistryKind]: z.output<(typeof SCHEMAS)[K]> };
/** What a registry file passes to its define* helper. */
export type EntryInputByKind = { [K in RegistryKind]: z.input<(typeof SCHEMAS)[K]> };
export type AnyRegistryEntry = EntryByKind[RegistryKind];

/** The platform registry kit bound to SysDraw's entry schemas (M01). */
const kit = createRegistryKit(SCHEMAS);

export function registryKindOf(value: unknown): RegistryKind | undefined {
  return kit.kindOf(value);
}

export { RegistryEntryError };

/** Exposed for discovery and the registry index (internal to this module). */
export const registryKit = kit;

function define<K extends RegistryKind>(kind: K, input: EntryInputByKind[K]): EntryByKind[K] {
  return kit.define(kind, input as z.input<(typeof SCHEMAS)[K]>) as EntryByKind[K];
}

export const defineComponent = (input: EntryInputByKind['component']) => define('component', input);
export const defineProtocol = (input: EntryInputByKind['protocol']) => define('protocol', input);
export const defineProvider = (input: EntryInputByKind['provider']) => define('provider', input);
export const defineProblem = (input: EntryInputByKind['problem']) => define('problem', input);
export const defineRule = (input: EntryInputByKind['rule']) => define('rule', input);
export const defineLesson = (input: EntryInputByKind['lesson']) => define('lesson', input);
