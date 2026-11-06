/** model — public API. Java parser (web worker) → CodeModel; code generator (J07). See README.md. */
export { ModelSession, parseProject } from './session';
export {
  createModelClient,
  EMPTY_MODEL,
  type ModelClient,
  type ModelClientOptions,
} from './client';
export { parseTypeRef, simpleName, elementOf, type TypeRef } from './types';
export {
  editCode,
  applyEdits,
  DRAWN_RELATION_KINDS,
  type DiagramEdit,
  type DrawnRelationKind,
  type EditOptions,
  type EditResult,
  type MemberRef,
  type NewTypeKind,
  type ParamSpec,
  type TextEdit,
} from './codegen';
