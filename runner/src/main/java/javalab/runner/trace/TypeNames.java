package javalab.runner.trace;

/**
 * Turns JVM type signatures into the short source-style names the memory view shows:
 * {@code Ljava/util/List<Ljava/lang/String;>;} → {@code List<String>}, {@code [I} → {@code int[]},
 * {@code Ldemo/Main$Inner;} → {@code Main.Inner}.
 */
public final class TypeNames {
  private TypeNames() {}

  /** Short name for a (generic) signature; falls back to the signature itself if it can't parse. */
  public static String simple(String signature) {
    if (signature == null || signature.isEmpty()) {
      return "?";
    }
    try {
      Parser p = new Parser(signature);
      String s = p.type();
      return p.pos == signature.length() ? s : signature;
    } catch (RuntimeException e) {
      return signature;
    }
  }

  /** {@code java.util.Map$Entry} → {@code Map.Entry}; {@code int[]} stays. */
  public static String simpleClassName(String fqn) {
    String s = fqn;
    int dot = s.lastIndexOf('.');
    if (dot >= 0 && !s.substring(dot).contains("[")) {
      s = s.substring(dot + 1);
    } else if (dot >= 0) {
      int br = s.indexOf('[');
      String base = s.substring(0, br);
      s = base.substring(base.lastIndexOf('.') + 1) + s.substring(br);
    }
    return s.replace('$', '.');
  }

  private static final class Parser {
    private final String s;
    int pos;

    Parser(String s) {
      this.s = s;
    }

    String type() {
      char c = s.charAt(pos++);
      return switch (c) {
        case 'Z' -> "boolean";
        case 'B' -> "byte";
        case 'S' -> "short";
        case 'C' -> "char";
        case 'I' -> "int";
        case 'J' -> "long";
        case 'F' -> "float";
        case 'D' -> "double";
        case 'V' -> "void";
        case '[' -> type() + "[]";
        case 'T' -> {
          int end = s.indexOf(';', pos);
          String name = s.substring(pos, end);
          pos = end + 1;
          yield name;
        }
        case 'L' -> classType();
        default -> throw new IllegalArgumentException("bad signature");
      };
    }

    /** After 'L': pkg/Outer<...>.Inner<...>; */
    private String classType() {
      StringBuilder name = new StringBuilder();
      StringBuilder out = new StringBuilder();
      while (true) {
        char c = s.charAt(pos++);
        if (c == ';') {
          out.append(shortName(name.toString()));
          return out.toString();
        }
        if (c == '<') {
          out.append(shortName(name.toString())).append('<');
          name.setLength(0);
          boolean first = true;
          while (s.charAt(pos) != '>') {
            if (!first) {
              out.append(", ");
            }
            first = false;
            out.append(typeArgument());
          }
          pos++; // '>'
          out.append('>');
          char next = s.charAt(pos++);
          if (next == ';') {
            return out.toString();
          }
          if (next == '.') {
            out.append('.');
            continue; // inner class of a generic outer
          }
          throw new IllegalArgumentException("bad signature");
        }
        name.append(c);
      }
    }

    private String typeArgument() {
      char c = s.charAt(pos);
      if (c == '*') {
        pos++;
        return "?";
      }
      if (c == '+') {
        pos++;
        return "? extends " + type();
      }
      if (c == '-') {
        pos++;
        return "? super " + type();
      }
      return type();
    }

    private static String shortName(String internal) {
      if (internal.isEmpty()) {
        return "";
      }
      String n = internal.substring(internal.lastIndexOf('/') + 1);
      return n.replace('$', '.');
    }
  }
}
