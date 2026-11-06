/** Readable Zod validation lives in the shared platform (M01); core re-exports it unchanged. */
export {
  formatIssues,
  formatPath,
  parseOrThrow,
  safeParseReadable,
  ValidationError,
  type ParseResult,
} from '@repo/platform';
