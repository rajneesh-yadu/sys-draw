/** model — public API. Java parser (web worker) → CodeModel; code generator (J07). See README.md. */
export { ModelSession, parseProject } from './session';
export {
  createModelClient,
  EMPTY_MODEL,
  type ModelClient,
  type ModelClientOptions,
} from './client';
export { parseTypeRef, simpleName, elementOf, type TypeRef } from './types';
