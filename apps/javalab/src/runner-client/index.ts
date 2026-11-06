/** runner-client — public API. Calls the local Java runner (127.0.0.1:7071): status, compile, trace, test, bytecode; recording. See README.md. */
export {
  createRunnerClient,
  isRunnerError,
  RunnerError,
  type RunnerClient,
  type RunnerClientOptions,
  type RunnerErrorKind,
  type TestRunResponse,
} from './client';
export {
  BytecodeResponseSchema,
  CompileResponseSchema,
  DEFAULT_RUNNER_URL,
  RunnerDiagnosticSchema,
  RunnerHealthSchema,
  RunnerTestResultSchema,
  RUNNER_START_COMMAND,
  TestResponseSchema,
  type BytecodeRequest,
  type BytecodeResponse,
  type CompileRequest,
  type CompileResponse,
  type RunLimits,
  type RunnerDiagnostic,
  type RunnerHealth,
  type RunnerTestResult,
  type TestRequest,
  type TraceRequest,
} from './protocol';
export { diagnosticSummary, toEditorDiagnostics, type ConvertedDiagnostics } from './diagnostics';
export {
  createRunnerMonitor,
  DEFAULT_OFFLINE_INTERVAL_MS,
  DEFAULT_ONLINE_INTERVAL_MS,
  type MonitorTimer,
  type RunnerMonitor,
  type RunnerMonitorOptions,
  type RunnerState,
  type RunnerStatus,
} from './status';
export { isTestFile, splitTestFiles } from './board-files';
export { recordTrace, RecordingError, traceJson, type RecordOptions } from './record';
