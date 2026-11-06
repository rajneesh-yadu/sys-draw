package javalab.runner;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/** One Java source file, e.g. {@code parking/ParkingLot.java}. Same shape as the app's SourceFile. */
public record SourceFile(String path, String content) {

  /** Same rule as apps/javalab/src/core/schemas/source.ts: lower-case package folders, Java name. */
  private static final Pattern JAVA_PATH =
      Pattern.compile("^([a-z_][a-z0-9_]*/)*[A-Za-z_$][A-Za-z0-9_$]*\\.java$");

  public static final int MAX_FILES = 300;
  public static final int MAX_FILE_CHARS = 1_000_000;

  /** Checks a request's files; {@code label} names the list in error messages. */
  public static List<SourceFile> validate(List<SourceFile> files, String label, boolean required) {
    if (files == null || files.isEmpty()) {
      if (required) {
        throw new BadRequestException("\"" + label + "\" must list at least one source file");
      }
      return List.of();
    }
    if (files.size() > MAX_FILES) {
      throw new BadRequestException("Too many files in \"" + label + "\" (max " + MAX_FILES + ")");
    }
    Set<String> seen = new HashSet<>();
    for (SourceFile f : files) {
      if (f == null || f.path() == null || f.content() == null) {
        throw new BadRequestException("Every file in \"" + label + "\" needs \"path\" and \"content\"");
      }
      if (!JAVA_PATH.matcher(f.path()).matches()) {
        throw new BadRequestException(
            "File path \"" + f.path() + "\" must look like \"pkg/sub/Name.java\" (lower-case package folders)");
      }
      if (f.content().length() > MAX_FILE_CHARS) {
        throw new BadRequestException("File \"" + f.path() + "\" is too large");
      }
      if (!seen.add(f.path())) {
        throw new BadRequestException("Duplicate file \"" + f.path() + "\"");
      }
    }
    return List.copyOf(files);
  }
}
