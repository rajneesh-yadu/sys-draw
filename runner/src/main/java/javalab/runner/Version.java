package javalab.runner;

/** Runner identity reported by GET /health. */
public final class Version {
  public static final String NAME = "javalab-runner";
  public static final String VERSION = "0.1.0";
  /** Java language levels a request may ask for ("javaVersion"). */
  public static final int[] JAVA_VERSIONS = {17, 21};

  private Version() {}

  /** 21 unless the request asks for 17; anything else is a bad request. */
  public static int release(Integer requested) {
    if (requested == null) {
      return 21;
    }
    for (int v : JAVA_VERSIONS) {
      if (v == requested) {
        return v;
      }
    }
    throw new BadRequestException("javaVersion must be 17 or 21");
  }
}
