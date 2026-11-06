/** diagram — public API. UML class diagram on React Flow (+ elkjs layout). See README.md. */
export { ClassDiagram, type ClassDiagramProps, type DiagramCursor } from './ClassDiagram';
export { packageFrames } from './frames';
export {
  buildView,
  boxSize,
  findAtCursor,
  headerRange,
  lineTarget,
  shortType,
  toBox,
  DEFAULT_FILTER,
  VISIBILITY_SYMBOL,
  type CodeTarget,
  type DiagramFilter,
  type DiagramHighlight,
  type UmlBox,
  type UmlLine,
  type UmlMember,
  type UmlView,
} from './uml';
export { layoutNewTypes, layoutAll, elkPositions, unplaced, type Positions } from './layout';
export { NOTATION, borderPoint, floatingEnds, type MarkerShape } from './notation';
export { EditDialog, type DialogState, type MemberTab } from './EditDialogs';
export {
  memberRefOf,
  parseParams,
  suggestRelation,
  RELATION_CHOICES,
  type EditOutcome,
  type RelationChoice,
} from './edit-forms';
