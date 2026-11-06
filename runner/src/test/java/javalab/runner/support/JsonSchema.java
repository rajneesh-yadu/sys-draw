package javalab.runner.support;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * A small JSON Schema (draft 2020-12) validator for the keywords Zod's {@code toJSONSchema}
 * emits. Unknown keywords fail loudly so a change in the exported schema can't be silently
 * ignored. Kept in the tests to avoid a dependency for one file.
 */
public final class JsonSchema {
  private static final Set<String> IGNORED =
      Set.of("$schema", "$id", "title", "description", "default", "examples", "$comment");
  private static final Set<String> SUPPORTED =
      Set.of(
          "type", "properties", "required", "additionalProperties", "const", "enum", "pattern",
          "minLength", "maxLength", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum",
          "items", "minItems", "maxItems", "anyOf", "oneOf", "allOf", "propertyNames", "$ref",
          "$defs", "definitions", "format");

  private final JsonNode root;

  public JsonSchema(JsonNode root) {
    this.root = root;
  }

  /** Problems as "path: message", at most {@code max}. Empty means valid. */
  public List<String> validate(JsonNode value, int max) {
    List<String> out = new ArrayList<>();
    check(root, value, "$", out, max);
    return out;
  }

  private void check(JsonNode s, JsonNode v, String path, List<String> out, int max) {
    if (out.size() >= max || s.isBoolean()) {
      if (s.isBoolean() && !s.asBoolean()) {
        out.add(path + ": not allowed");
      }
      return;
    }
    for (Iterator<String> it = s.fieldNames(); it.hasNext(); ) {
      String k = it.next();
      if (!IGNORED.contains(k) && !SUPPORTED.contains(k)) {
        throw new IllegalArgumentException("Unsupported JSON Schema keyword \"" + k + "\" at " + path);
      }
    }
    if (s.has("$ref")) {
      check(resolve(s.get("$ref").asText()), v, path, out, max);
    }
    if (s.has("type") && !typeMatches(s.get("type"), v)) {
      out.add(path + ": expected " + s.get("type") + ", got " + v.getNodeType());
      return;
    }
    if (s.has("const") && !equalJson(s.get("const"), v)) {
      out.add(path + ": expected " + s.get("const") + ", got " + v);
    }
    if (s.has("enum")) {
      boolean ok = false;
      for (JsonNode e : s.get("enum")) {
        ok |= equalJson(e, v);
      }
      if (!ok) {
        out.add(path + ": " + v + " is not one of " + s.get("enum"));
      }
    }
    if (v.isTextual()) {
      String t = v.asText();
      int len = t.codePointCount(0, t.length());
      if (s.has("minLength") && len < s.get("minLength").asInt()) {
        out.add(path + ": shorter than " + s.get("minLength"));
      }
      if (s.has("maxLength") && len > s.get("maxLength").asInt()) {
        out.add(path + ": longer than " + s.get("maxLength"));
      }
      if (s.has("pattern") && !Pattern.compile(s.get("pattern").asText()).matcher(t).find()) {
        out.add(path + ": \"" + t + "\" does not match " + s.get("pattern").asText());
      }
    }
    if (v.isNumber()) {
      double d = v.asDouble();
      if (s.has("minimum") && d < s.get("minimum").asDouble()) {
        out.add(path + ": " + v + " < " + s.get("minimum"));
      }
      if (s.has("maximum") && d > s.get("maximum").asDouble()) {
        out.add(path + ": " + v + " > " + s.get("maximum"));
      }
      if (s.has("exclusiveMinimum") && d <= s.get("exclusiveMinimum").asDouble()) {
        out.add(path + ": " + v + " <= " + s.get("exclusiveMinimum"));
      }
      if (s.has("exclusiveMaximum") && d >= s.get("exclusiveMaximum").asDouble()) {
        out.add(path + ": " + v + " >= " + s.get("exclusiveMaximum"));
      }
    }
    if (v.isArray()) {
      if (s.has("minItems") && v.size() < s.get("minItems").asInt()) {
        out.add(path + ": fewer than " + s.get("minItems") + " items");
      }
      if (s.has("maxItems") && v.size() > s.get("maxItems").asInt()) {
        out.add(path + ": more than " + s.get("maxItems") + " items");
      }
      if (s.has("items")) {
        for (int i = 0; i < v.size(); i++) {
          check(s.get("items"), v.get(i), path + "[" + i + "]", out, max);
        }
      }
    }
    if (v.isObject()) {
      JsonNode props = s.path("properties");
      if (s.has("required")) {
        for (JsonNode r : s.get("required")) {
          if (!v.has(r.asText())) {
            out.add(path + ": missing \"" + r.asText() + "\"");
          }
        }
      }
      for (Iterator<Map.Entry<String, JsonNode>> it = v.fields(); it.hasNext(); ) {
        Map.Entry<String, JsonNode> e = it.next();
        String p = path + "." + e.getKey();
        if (s.has("propertyNames")) {
          check(s.get("propertyNames"), com.fasterxml.jackson.databind.node.TextNode.valueOf(e.getKey()), p + "(name)", out, max);
        }
        if (props.has(e.getKey())) {
          check(props.get(e.getKey()), e.getValue(), p, out, max);
        } else if (s.has("additionalProperties")) {
          JsonNode ap = s.get("additionalProperties");
          if (ap.isBoolean() && !ap.asBoolean()) {
            out.add(path + ": unexpected property \"" + e.getKey() + "\"");
          } else if (ap.isObject()) {
            check(ap, e.getValue(), p, out, max);
          }
        }
      }
    }
    if (s.has("allOf")) {
      for (JsonNode sub : s.get("allOf")) {
        check(sub, v, path, out, max);
      }
    }
    if (s.has("anyOf") || s.has("oneOf")) {
      String kw = s.has("anyOf") ? "anyOf" : "oneOf";
      int matches = 0;
      List<String> best = null;
      for (JsonNode sub : s.get(kw)) {
        List<String> errs = new ArrayList<>();
        check(sub, v, path, errs, max);
        if (errs.isEmpty()) {
          matches++;
        } else if (best == null || errs.size() < best.size()) {
          best = errs;
        }
      }
      if (matches == 0) {
        out.add(path + ": matches no " + kw + " option (closest: " + best + ")");
      } else if (kw.equals("oneOf") && matches > 1) {
        out.add(path + ": matches " + matches + " oneOf options");
      }
    }
  }

  private JsonNode resolve(String ref) {
    if (!ref.startsWith("#")) {
      throw new IllegalArgumentException("Only local $ref supported: " + ref);
    }
    JsonNode n = root.at(ref.substring(1));
    if (n.isMissingNode()) {
      throw new IllegalArgumentException("Unresolved $ref " + ref);
    }
    return n;
  }

  private static boolean typeMatches(JsonNode type, JsonNode v) {
    if (type.isArray()) {
      for (JsonNode t : type) {
        if (typeMatches(t, v)) {
          return true;
        }
      }
      return false;
    }
    return switch (type.asText()) {
      case "object" -> v.isObject();
      case "array" -> v.isArray();
      case "string" -> v.isTextual();
      case "boolean" -> v.isBoolean();
      case "null" -> v.isNull();
      case "number" -> v.isNumber();
      case "integer" -> v.isIntegralNumber() || (v.isNumber() && v.asDouble() == Math.rint(v.asDouble()));
      default -> throw new IllegalArgumentException("Unknown type " + type);
    };
  }

  private static boolean equalJson(JsonNode a, JsonNode b) {
    if (a.isNumber() && b.isNumber()) {
      return a.asDouble() == b.asDouble();
    }
    return a.equals(b);
  }
}
