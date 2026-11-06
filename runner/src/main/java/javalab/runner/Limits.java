package javalab.runner;

/**
 * Run limits. Requests may lower or raise them up to the caps; the defaults are the spec's
 * (10 s, 50,000 steps, 1 MB output, 256 MB heap).
 */
public record Limits(long timeoutMs, int maxSteps, int maxOutputBytes) {

  public static final long DEFAULT_TIMEOUT_MS = 10_000;
  public static final int DEFAULT_MAX_STEPS = 50_000;
  public static final int DEFAULT_MAX_OUTPUT_BYTES = 1 << 20;
  public static final int HEAP_MB = 256;

  public static final long MAX_TIMEOUT_MS = 60_000;
  public static final int MAX_STEPS_CAP = 200_000;
  public static final int MAX_OUTPUT_CAP = 4 << 20;

  public static final Limits DEFAULT =
      new Limits(DEFAULT_TIMEOUT_MS, DEFAULT_MAX_STEPS, DEFAULT_MAX_OUTPUT_BYTES);

  /** What a request may send: any field may be null (= default). */
  public record Input(Long timeoutMs, Integer maxSteps, Integer maxOutputBytes) {}

  public static Limits from(Input in) {
    if (in == null) {
      return DEFAULT;
    }
    return new Limits(
        clamp(in.timeoutMs(), DEFAULT_TIMEOUT_MS, 100, MAX_TIMEOUT_MS, "timeoutMs"),
        (int) clamp(in.maxSteps() == null ? null : in.maxSteps().longValue(), DEFAULT_MAX_STEPS, 1,
            MAX_STEPS_CAP, "maxSteps"),
        (int) clamp(in.maxOutputBytes() == null ? null : in.maxOutputBytes().longValue(),
            DEFAULT_MAX_OUTPUT_BYTES, 1, MAX_OUTPUT_CAP, "maxOutputBytes"));
  }

  private static long clamp(Long v, long def, long min, long max, String name) {
    if (v == null) {
      return def;
    }
    if (v < min || v > max) {
      throw new BadRequestException("limits." + name + " must be between " + min + " and " + max);
    }
    return v;
  }
}
