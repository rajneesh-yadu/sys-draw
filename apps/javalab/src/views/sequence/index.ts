/** views / sequence — public API. Sequence diagram generated from a trace's call/return/exception events. See README.md. */
export { SequenceView, SEQUENCE_WINDOW, type SequenceViewProps } from './SequenceView';
export {
  buildSequence,
  messageAt,
  stackLines,
  type Activation,
  type Lifeline,
  type MessageKind,
  type SeqMessage,
  type SequenceModel,
  type SequenceOptions,
} from './model';
