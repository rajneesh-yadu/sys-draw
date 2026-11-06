/** problems — public API. LLD problem engine: guided steps, test runs, rubric scoring, reference comparison. See README.md. */
export {
  changedFiles,
  overlayFiles,
  referenceStages,
  sameCode,
  testClassOf,
  touchedCount,
  type FileChanges,
  type ReferenceStage,
} from './files';
export {
  allPass,
  groupOfFile,
  groupResults,
  notCompiledResults,
  problemTestRequest,
  uncompiledFollowUps,
  testGroups,
  type GroupResult,
  type TestGroupId,
  type TestGroupSpec,
} from './tests';
export {
  changedAnswers,
  followUpWindow,
  isStarterCode,
  newProgress,
  nextFollowUp,
  problemBoardFiles,
} from './progress';
export { extractNouns, highlightNouns, singular, type NounCandidate, type TextPart } from './nouns';
export {
  checkStep,
  checkSteps,
  followUpStatus,
  runGroups,
  runIsStale,
  scoreRubric,
  type ProblemInputs,
  type RubricItemScore,
  type RubricScore,
  type StepStatus,
} from './evaluate';
export { ProblemStart, Requirements } from './ProblemStart';
export {
  ListEditor,
  NounHelper,
  ProblemPanel,
  Rubric,
  type FollowUpRow,
  type ProblemPanelProps,
} from './ProblemPanel';
