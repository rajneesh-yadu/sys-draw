/** Source files and shared small schemas used by boards, traces and registry entries. */
import { z } from 'zod';

/** `parking/ParkingLot.java`: package folders then a Java file name. */
const JAVA_PATH = /^([a-z_][a-z0-9_]*\/)*[A-Za-z_$][A-Za-z0-9_$]*\.java$/;

export const SourceFileSchema = z.object({
  path: z
    .string()
    .regex(JAVA_PATH, 'must look like "pkg/sub/Name.java" (lower-case package folders)'),
  content: z.string(),
});
export type SourceFile = z.infer<typeof SourceFileSchema>;

/** A list of source files with unique paths. */
export const SourceFilesSchema = z.array(SourceFileSchema).superRefine((files, ctx) => {
  const seen = new Set<string>();
  files.forEach((f, i) => {
    if (seen.has(f.path)) {
      ctx.addIssue({ code: 'custom', path: [i, 'path'], message: `Duplicate file "${f.path}"` });
    }
    seen.add(f.path);
  });
});

/** `demo.Main` → `demo/Main.java` (nested classes `demo.Main$Inner` live in the same file). */
export function fileOfClass(fqn: string): string {
  const top = fqn.split('$')[0] ?? fqn;
  return `${top.replace(/\./g, '/')}.java`;
}

/** Java fully-qualified type name: `parking.ParkingLot`, `java.util.HashMap`, `demo.Main$Inner`. */
export const FQN_RE = /^([a-z_][a-zA-Z0-9_]*\.)*[A-Za-z_$][A-Za-z0-9_$]*$/;
export const FqnSchema = z.string().regex(FQN_RE, 'must be a Java type name like "pkg.Name"');
