package javalab.runner.trace;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sun.jdi.ArrayReference;
import com.sun.jdi.BooleanValue;
import com.sun.jdi.ByteValue;
import com.sun.jdi.CharValue;
import com.sun.jdi.ClassObjectReference;
import com.sun.jdi.ClassType;
import com.sun.jdi.DoubleValue;
import com.sun.jdi.Field;
import com.sun.jdi.FloatValue;
import com.sun.jdi.IntegerValue;
import com.sun.jdi.LongValue;
import com.sun.jdi.ObjectCollectedException;
import com.sun.jdi.ObjectReference;
import com.sun.jdi.PrimitiveValue;
import com.sun.jdi.ReferenceType;
import com.sun.jdi.ShortValue;
import com.sun.jdi.StringReference;
import com.sun.jdi.ThreadReference;
import com.sun.jdi.Value;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import javalab.runner.Json;

/**
 * Reads values and the objects reachable from them, turning them into the trace's {@code Value}
 * and {@code HeapObject} JSON.
 *
 * <ul>
 *   <li>Objects get ids {@code @1, @2, ...} in the order they are first seen, so traces of the
 *       same program are identical run to run.
 *   <li>User objects show their fields; strings, boxed values, arrays and lambdas have their own
 *       kinds. JDK objects are <b>summarised</b> (a list's elements, a map's entries keyed by key
 *       text) unless a renderer hint names their class: then their real internals are sent
 *       ({@code HashMap.table}, nodes, ...), and so are the JDK objects inside them.
 *   <li>Each walk expands at most {@link #MAX_OBJECTS} objects to depth {@link #MAX_DEPTH} ({@link
 *       #MAX_INTERNALS_DEPTH} inside a renderer's internals). Beyond
 *       that an object already on the heap keeps its last state; a new one is sent as a stub (class
 *       and kind only), so every reference still points at something.
 * </ul>
 */
final class HeapWalker {
  static final int MAX_DEPTH = 16;
  /**
   * Depth limit inside a renderer's internals (linked nodes, tree nodes, bucket chains): a
   * 40-element LinkedList is 20 nodes deep from either end, so {@link #MAX_DEPTH} would cut it.
   * {@link #MAX_OBJECTS} still bounds the walk.
   */
  static final int MAX_INTERNALS_DEPTH = 128;
  static final int MAX_OBJECTS = 400;
  static final int MAX_ELEMENTS = 100;
  static final int MAX_STRING_CHARS = 2_000;

  private static final Set<String> BOXED =
      Set.of(
          "java.lang.Integer", "java.lang.Long", "java.lang.Short", "java.lang.Byte",
          "java.lang.Character", "java.lang.Boolean", "java.lang.Float", "java.lang.Double");

  private final Predicate<ReferenceType> isUser;
  private final Set<String> hints;
  private final Set<Long> constructedStrings;
  private final Map<String, ObjectNode> heap;

  private final Map<Long, String> ids = new HashMap<>();
  private int nextId = 1;
  private final Map<ReferenceType, List<Field>> userFields = new HashMap<>();
  private final Map<ReferenceType, List<Field>> allFields = new HashMap<>();
  private final Map<ReferenceType, String> hintOf = new HashMap<>();

  // per walk
  private final ArrayDeque<Pending> queue = new ArrayDeque<>();
  private final Set<Long> queued = new HashSet<>();
  private Map<String, ObjectNode> result = new LinkedHashMap<>();
  private int expanded;

  private record Pending(ObjectReference ref, int depth, boolean internals) {}

  /**
   * @param heap the recorder's current heap (read only): decides whether an object past the limits
   *     can be left alone
   */
  HeapWalker(
      Predicate<ReferenceType> isUser,
      Set<String> hints,
      Set<Long> constructedStrings,
      Map<String, ObjectNode> heap) {
    this.isUser = isUser;
    this.hints = hints;
    this.constructedStrings = constructedStrings;
    this.heap = heap;
  }

  /** Starts a walk: values converted from now on are its roots. */
  void begin() {
    queue.clear();
    queued.clear();
    result = new LinkedHashMap<>();
    expanded = 0;
  }

  /** Expands everything queued and returns the objects read in this walk, by id. */
  Map<String, ObjectNode> finish() {
    while (!queue.isEmpty()) {
      Pending p = queue.poll();
      try {
        ObjectNode node = read(p);
        if (node != null) {
          result.put(node.get("id").asText(), node);
        }
      } catch (ObjectCollectedException e) {
        // collected between events: keep whatever the heap had
        String id = ids.get(p.ref().uniqueID());
        if (id != null && !heap.containsKey(id)) {
          result.put(id, stub(p.ref(), id));
        }
      }
    }
    return result;
  }

  /** Heap id of an object (assigned on first sight). */
  String idOf(ObjectReference o) {
    return ids.computeIfAbsent(o.uniqueID(), k -> "@" + nextId++);
  }

  /** A root reference (monitor, exception, ...): makes sure the object is on the heap. */
  String root(ObjectReference o) {
    enqueue(o, 0, false);
    return idOf(o);
  }

  /** Converts a root value (local, static, return value); references are queued for the walk. */
  ObjectNode value(Value v) {
    return value(v, 0, false);
  }

  private ObjectNode value(Value v, int depth, boolean internals) {
    ObjectNode n = Json.object();
    if (v == null) {
      n.put("k", "null");
    } else if (v instanceof ObjectReference o) {
      n.put("k", "ref");
      n.put("id", idOf(o));
      enqueue(o, depth, internals);
    } else if (v instanceof PrimitiveValue p) {
      n.put("k", "prim");
      prim(n, p);
    } else {
      n.put("k", "null");
    }
    return n;
  }

  private void enqueue(ObjectReference o, int depth, boolean internals) {
    if (queued.add(o.uniqueID())) {
      queue.add(new Pending(o, depth, internals));
    }
  }

  static void prim(ObjectNode n, PrimitiveValue p) {
    if (p instanceof BooleanValue b) {
      n.put("type", "boolean").put("v", b.value());
    } else if (p instanceof CharValue c) {
      n.put("type", "char").put("v", String.valueOf(c.value()));
    } else if (p instanceof ByteValue b) {
      n.put("type", "byte").put("v", b.value());
    } else if (p instanceof ShortValue s) {
      n.put("type", "short").put("v", s.value());
    } else if (p instanceof IntegerValue i) {
      n.put("type", "int").put("v", i.value());
    } else if (p instanceof LongValue l) {
      long v = l.value();
      n.put("type", "long");
      if (Math.abs(v) <= (1L << 53)) {
        n.put("v", v);
      } else {
        n.put("v", Long.toString(v));
      }
    } else if (p instanceof FloatValue f) {
      n.put("type", "float");
      putFloating(n, f.value());
    } else if (p instanceof DoubleValue d) {
      n.put("type", "double");
      putFloating(n, d.value());
    }
  }

  private static void putFloating(ObjectNode n, double d) {
    if (Double.isFinite(d)) {
      n.put("v", d);
    } else {
      n.put("v", Double.toString(d)); // NaN, Infinity: JSON has no number for them
    }
  }

  /** The class-static object of a user class, or null if it has no static fields. */
  ObjectNode statics(ReferenceType t) {
    List<Field> fields = new ArrayList<>();
    for (Field f : t.fields()) {
      if (f.isStatic() && !f.isSynthetic()) {
        fields.add(f);
      }
    }
    if (fields.isEmpty()) {
      return null;
    }
    Map<Field, Value> values = t.getValues(fields);
    ObjectNode node = Json.object();
    node.put("id", "@static:" + t.name());
    node.put("cls", t.name());
    node.put("kind", "class-static");
    ObjectNode fs = node.putObject("fields");
    for (Field f : fields) {
      fs.set(f.name(), value(values.get(f)));
    }
    return node;
  }

  // ---------------------------------------------------------------------------------------------

  private ObjectNode read(Pending p) {
    ObjectReference o = p.ref();
    String id = idOf(o);
    ReferenceType type = o.referenceType();
    String cls = type.name();

    if (o instanceof StringReference s) {
      return string(s, id);
    }
    if (BOXED.contains(cls)) {
      return boxed(o, id, type);
    }
    int maxDepth = p.internals() || hintFor(type) != null ? MAX_INTERNALS_DEPTH : MAX_DEPTH;
    boolean limited = p.depth() > maxDepth || expanded >= MAX_OBJECTS;
    if (limited) {
      return heap.containsKey(id) ? null : stub(o, id);
    }
    expanded++;
    int child = p.depth() + 1;

    if (o instanceof ArrayReference a) {
      return array(a, id, child, p.internals());
    }
    ObjectNode node = Json.object();
    node.put("id", id);
    if (cls.contains("$$Lambda")) {
      node.put("cls", lambdaName(cls));
      node.put("kind", "lambda");
      putFields(node, o, allFields(type), child, p.internals());
      return node;
    }
    node.put("cls", cls);
    node.put("kind", "object");
    if (isUser.test(type)) {
      putFields(node, o, userFields(type), child, false);
      return node;
    }
    String hint = hintFor(type);
    if (hint != null || p.internals()) {
      if (hint != null) {
        node.put("renderHint", hint);
      }
      putFields(node, o, allFields(type), child, true);
      return node;
    }
    summarise(node, o, type, child);
    return node;
  }

  private ObjectNode stub(ObjectReference o, String id) {
    ObjectNode node = Json.object();
    node.put("id", id);
    String cls = o.referenceType().name();
    if (o instanceof ArrayReference a) {
      node.put("cls", cls);
      node.put("kind", "array");
      node.putArray("elements");
      node.putObject("fields").set("length", intValue(a.length()));
    } else if (cls.contains("$$Lambda")) {
      node.put("cls", lambdaName(cls));
      node.put("kind", "lambda");
    } else {
      node.put("cls", cls);
      node.put("kind", "object");
    }
    return node;
  }

  private ObjectNode string(StringReference s, String id) {
    ObjectNode node = Json.object();
    node.put("id", id);
    node.put("cls", "java.lang.String");
    node.put("kind", "string");
    String text = s.value();
    if (text.length() > MAX_STRING_CHARS) {
      text = text.substring(0, MAX_STRING_CHARS) + "…";
    }
    node.put("text", text);
    // Strings built by a constructor (new String, concatenation, toString, ...) are ordinary heap
    // strings; the JVM creates literals (the pool) without one. See Tracer's String breakpoints.
    node.put("interned", !constructedStrings.contains(s.uniqueID()));
    return node;
  }

  private ObjectNode boxed(ObjectReference o, String id, ReferenceType type) {
    ObjectNode node = Json.object();
    node.put("id", id);
    node.put("cls", type.name());
    node.put("kind", "boxed");
    Field f = type.fieldByName("value");
    ObjectNode fields = node.putObject("fields");
    if (f != null) {
      fields.set("value", value(o.getValue(f)));
    }
    return node;
  }

  private ObjectNode array(ArrayReference a, String id, int child, boolean internals) {
    ObjectNode node = Json.object();
    node.put("id", id);
    node.put("cls", a.referenceType().name());
    node.put("kind", "array");
    int len = a.length();
    int n = Math.min(len, internals ? Math.max(MAX_ELEMENTS, 256) : MAX_ELEMENTS);
    ArrayNode els = node.putArray("elements");
    if (n > 0) {
      for (Value v : a.getValues(0, n)) {
        els.add(value(v, child, internals));
      }
    }
    if (n < len) {
      node.putObject("fields").set("length", intValue(len));
    }
    return node;
  }

  private void putFields(
      ObjectNode node, ObjectReference o, List<Field> fields, int child, boolean internals) {
    ObjectNode out = node.putObject("fields");
    if (fields.isEmpty()) {
      return;
    }
    Map<Field, Value> values = o.getValues(fields);
    Map<String, Integer> names = new HashMap<>();
    for (Field f : fields) {
      names.merge(f.name(), 1, Integer::sum);
    }
    for (Field f : fields) {
      String name = names.get(f.name()) > 1 ? simpleOwner(f) + "." + f.name() : f.name();
      String alias = alias(f);
      out.set(alias != null ? alias : name, value(values.get(f), child, internals));
    }
  }

  /** Inherited JDK fields shown on user objects under friendlier names. */
  private static String alias(Field f) {
    String owner = f.declaringType().name();
    if (owner.equals("java.lang.Throwable") && f.name().equals("detailMessage")) {
      return "message";
    }
    return null;
  }

  private static String simpleOwner(Field f) {
    return TypeNames.simpleClassName(f.declaringType().name());
  }

  /** Fields a user object shows: its own classes' fields, plus Enum name/ordinal, Throwable message. */
  private List<Field> userFields(ReferenceType type) {
    return userFields.computeIfAbsent(
        type,
        t -> {
          List<Field> out = new ArrayList<>();
          List<ReferenceType> chain = new ArrayList<>();
          if (t instanceof ClassType c) {
            for (ClassType k = c; k != null; k = k.superclass()) {
              chain.add(0, k);
            }
          } else {
            chain.add(t);
          }
          for (ReferenceType k : chain) {
            String n = k.name();
            if (isUser.test(k)) {
              for (Field f : k.fields()) {
                if (!f.isStatic() && !f.isSynthetic()) {
                  out.add(f);
                }
              }
            } else if (n.equals("java.lang.Enum")) {
              addNamed(out, k, "name", "ordinal");
            } else if (n.equals("java.lang.Throwable")) {
              addNamed(out, k, "detailMessage");
            }
          }
          return List.copyOf(out);
        });
  }

  private static void addNamed(List<Field> out, ReferenceType k, String... names) {
    for (String n : names) {
      for (Field f : k.fields()) {
        if (f.name().equals(n) && !f.isStatic()) {
          out.add(f);
        }
      }
    }
  }

  /** Every instance field up the hierarchy (internals mode, lambdas). */
  private List<Field> allFields(ReferenceType type) {
    return allFields.computeIfAbsent(
        type,
        t -> {
          List<Field> out = new ArrayList<>();
          List<ReferenceType> chain = new ArrayList<>();
          if (t instanceof ClassType c) {
            for (ClassType k = c; k != null && !k.name().equals("java.lang.Object"); k = k.superclass()) {
              chain.add(0, k);
            }
          } else {
            chain.add(t);
          }
          for (ReferenceType k : chain) {
            for (Field f : k.fields()) {
              if (!f.isStatic()) {
                out.add(f);
              }
            }
          }
          return List.copyOf(out);
        });
  }

  private String hintFor(ReferenceType type) {
    if (hints.isEmpty()) {
      return null;
    }
    return hintOf.computeIfAbsent(
        type,
        t -> {
          if (t instanceof ClassType c) {
            for (ClassType k = c; k != null; k = k.superclass()) {
              if (hints.contains(k.name())) {
                return k.name();
              }
            }
          } else if (hints.contains(t.name())) {
            return t.name();
          }
          return null;
        });
  }

  static String lambdaName(String cls) {
    int slash = cls.indexOf('/');
    return slash > 0 ? cls.substring(0, slash) : cls;
  }

  private static ObjectNode intValue(int v) {
    ObjectNode n = Json.object();
    n.put("k", "prim").put("type", "int").put("v", v);
    return n;
  }

  // ---------------------------------------------------------------------------------------------
  // Summaries of JDK objects (no renderer hint): what a Java developer would see in a debugger.

  private void summarise(ObjectNode node, ObjectReference o, ReferenceType type, int child) {
    String cls = type.name();
    if (o instanceof ClassObjectReference c) {
      node.put("text", "class " + c.reflectedType().name());
      node.putObject("fields");
      return;
    }
    if (o instanceof ThreadReference t) {
      node.put("text", t.name());
      node.putObject("fields");
      return;
    }
    List<Value> elements = new ArrayList<>();
    LinkedHashMap<Value, Value> entries = new LinkedHashMap<>();
    int[] size = {-1};
    boolean collection = collect(o, type, elements, entries, size);
    ObjectNode fields = node.putObject("fields");
    if (collection) {
      node.put("renderHint", cls);
      if (entries.isEmpty() && !elements.isEmpty() || isListLike(type)) {
        ArrayNode els = node.putArray("elements");
        for (Value v : elements) {
          els.add(value(v, child, false));
        }
        if (size[0] >= 0) {
          fields.set("size", intValue(size[0]));
        }
      } else {
        for (Map.Entry<Value, Value> e : entries.entrySet()) {
          fields.set(keyText(e.getKey(), child), value(e.getValue(), child, false));
        }
      }
      return;
    }
    // Small value-like JDK types
    if (cls.startsWith("java.util.concurrent.atomic.Atomic") || cls.equals("java.util.Optional")) {
      Field f = type.fieldByName("value");
      if (f != null) {
        fields.set("value", value(o.getValue(f), child, false));
      }
      return;
    }
    if (cls.equals("java.lang.StringBuilder") || cls.equals("java.lang.StringBuffer")) {
      String text = builderText(o, type);
      if (text != null) {
        node.put("text", text);
      }
      return;
    }
    if (isSubclassOf(type, "java.lang.Throwable")) {
      Field f = type.fieldByName("detailMessage");
      if (f != null) {
        fields.set("message", value(o.getValue(f), child, false));
      }
      return;
    }
    if (isSubclassOf(type, "java.lang.Enum")) {
      Field f = type.fieldByName("name");
      if (f != null) {
        fields.set("name", value(o.getValue(f), child, false));
      }
    }
  }

  private boolean isListLike(ReferenceType type) {
    return !isSubclassOf(type, "java.util.AbstractMap")
        && !type.name().startsWith("java.util.ImmutableCollections$Map")
        && !type.name().contains("Map");
  }

  /** Text for a map key: strings, boxed values and enums by value, other objects by heap id. */
  private String keyText(Value k, int child) {
    if (k == null) {
      return "null";
    }
    if (k instanceof StringReference s) {
      return s.value();
    }
    if (k instanceof PrimitiveValue p) {
      return p.toString();
    }
    ObjectReference o = (ObjectReference) k;
    ReferenceType t = o.referenceType();
    if (BOXED.contains(t.name())) {
      Value v = o.getValue(t.fieldByName("value"));
      return v instanceof CharValue c ? String.valueOf(c.value()) : String.valueOf(v);
    }
    if (isSubclassOf(t, "java.lang.Enum")) {
      Value n = o.getValue(t.fieldByName("name"));
      if (n instanceof StringReference s) {
        return s.value();
      }
    }
    enqueue(o, child, false);
    return idOf(o);
  }

  /**
   * Fills elements (lists, sets, queues) or entries (maps) for known JDK collections; returns
   * false if the class isn't one.
   */
  private boolean collect(
      ObjectReference o,
      ReferenceType type,
      List<Value> elements,
      LinkedHashMap<Value, Value> entries,
      int[] size) {
    String cls = type.name();
    switch (cls) {
      case "java.util.ArrayList" -> {
        size[0] = intField(o, "size");
        arrayPrefix(o, "elementData", size[0], elements);
        return true;
      }
      case "java.util.Vector", "java.util.Stack" -> {
        size[0] = intField(o, "elementCount");
        arrayPrefix(o, "elementData", size[0], elements);
        return true;
      }
      case "java.util.LinkedList" -> {
        size[0] = intField(o, "size");
        ObjectReference n = ref(o, "first");
        while (n != null && elements.size() < MAX_ELEMENTS) {
          elements.add(field(n, "item"));
          n = ref(n, "next");
        }
        return true;
      }
      case "java.util.ArrayDeque" -> {
        ArrayReference a = (ArrayReference) ref(o, "elements");
        int head = intField(o, "head");
        int tail = intField(o, "tail");
        if (a != null && a.length() > 0) {
          int len = a.length();
          for (int i = head; i != tail && elements.size() < MAX_ELEMENTS; i = (i + 1) % len) {
            elements.add(a.getValue(i));
          }
          size[0] = ((tail - head) % len + len) % len;
        }
        return true;
      }
      case "java.util.PriorityQueue" -> {
        size[0] = intField(o, "size");
        arrayPrefix(o, "queue", size[0], elements);
        return true;
      }
      case "java.util.concurrent.CopyOnWriteArrayList" -> {
        ArrayReference a = (ArrayReference) ref(o, "array");
        size[0] = a == null ? 0 : a.length();
        arrayPrefix(o, "array", size[0], elements);
        return true;
      }
      case "java.util.Arrays$ArrayList" -> {
        ArrayReference a = (ArrayReference) ref(o, "a");
        size[0] = a == null ? 0 : a.length();
        arrayPrefix(o, "a", size[0], elements);
        return true;
      }
      case "java.util.ImmutableCollections$ListN", "java.util.ImmutableCollections$SetN" -> {
        ArrayReference a = (ArrayReference) ref(o, "elements");
        if (a != null) {
          for (Value v : a.getValues(0, Math.min(a.length(), MAX_ELEMENTS))) {
            if (v != null || cls.endsWith("ListN")) {
              elements.add(v);
            }
          }
        }
        size[0] = cls.endsWith("ListN") ? (a == null ? 0 : a.length()) : intFieldOr(o, "size", elements.size());
        return true;
      }
      case "java.util.ImmutableCollections$List12", "java.util.ImmutableCollections$Set12" -> {
        for (String f : new String[] {"e0", "e1"}) {
          Value v = field(o, f);
          if (v instanceof ObjectReference r && !r.referenceType().name().equals("java.lang.Object")) {
            elements.add(v);
          }
        }
        size[0] = elements.size();
        return true;
      }
      case "java.util.ImmutableCollections$MapN" -> {
        ArrayReference a = (ArrayReference) ref(o, "table");
        if (a != null) {
          List<Value> t = a.getValues();
          for (int i = 0; i + 1 < t.size() && entries.size() < MAX_ELEMENTS; i += 2) {
            if (t.get(i) != null) {
              entries.put(t.get(i), t.get(i + 1));
            }
          }
        }
        return true;
      }
      case "java.util.ImmutableCollections$Map1" -> {
        entries.put(field(o, "k0"), field(o, "v0"));
        return true;
      }
      case "java.util.HashSet", "java.util.LinkedHashSet" -> {
        ObjectReference m = ref(o, "map");
        if (m != null) {
          LinkedHashMap<Value, Value> inner = new LinkedHashMap<>();
          hashMapEntries(m, inner);
          elements.addAll(inner.keySet());
          size[0] = intField(m, "size");
        }
        return true;
      }
      case "java.util.TreeSet" -> {
        ObjectReference m = ref(o, "m");
        if (m != null && m.referenceType().name().equals("java.util.TreeMap")) {
          LinkedHashMap<Value, Value> inner = new LinkedHashMap<>();
          treeEntries(ref(m, "root"), inner);
          elements.addAll(inner.keySet());
          size[0] = intField(m, "size");
        }
        return true;
      }
      case "java.util.HashMap", "java.util.LinkedHashMap" -> {
        hashMapEntries(o, entries);
        return true;
      }
      case "java.util.TreeMap" -> {
        treeEntries(ref(o, "root"), entries);
        return true;
      }
      case "java.util.concurrent.ConcurrentHashMap" -> {
        concurrentEntries(o, entries);
        return true;
      }
      default -> {
        // Collections.unmodifiableX / synchronizedX: show what they wrap
        if (cls.startsWith("java.util.Collections$Unmodifiable")
            || cls.startsWith("java.util.Collections$Synchronized")) {
          ObjectReference inner = ref(o, "m") != null ? ref(o, "m") : ref(o, "c");
          if (inner != null && !inner.equals(o)) {
            return collect(inner, inner.referenceType(), elements, entries, size);
          }
        }
        return false;
      }
    }
  }

  private void hashMapEntries(ObjectReference map, LinkedHashMap<Value, Value> out) {
    if (map.referenceType().name().equals("java.util.LinkedHashMap")) {
      ObjectReference e = ref(map, "head");
      while (e != null && out.size() < MAX_ELEMENTS) {
        out.put(field(e, "key"), field(e, "value"));
        e = ref(e, "after");
      }
      return;
    }
    ArrayReference table = (ArrayReference) ref(map, "table");
    if (table == null) {
      return;
    }
    for (Value b : table.getValues()) {
      ObjectReference e = (ObjectReference) b;
      while (e != null && out.size() < MAX_ELEMENTS) {
        out.put(field(e, "key"), field(e, "value"));
        e = ref(e, "next");
      }
    }
  }

  private void treeEntries(ObjectReference node, LinkedHashMap<Value, Value> out) {
    // iterative in-order walk
    ArrayDeque<ObjectReference> stack = new ArrayDeque<>();
    ObjectReference n = node;
    while ((n != null || !stack.isEmpty()) && out.size() < MAX_ELEMENTS) {
      while (n != null) {
        stack.push(n);
        n = ref(n, "left");
      }
      n = stack.pop();
      out.put(field(n, "key"), field(n, "value"));
      n = ref(n, "right");
    }
  }

  private void concurrentEntries(ObjectReference map, LinkedHashMap<Value, Value> out) {
    ArrayReference table = (ArrayReference) ref(map, "table");
    if (table == null) {
      return;
    }
    for (Value b : table.getValues()) {
      ObjectReference e = (ObjectReference) b;
      if (e != null && e.referenceType().name().endsWith("$TreeBin")) {
        e = ref(e, "first");
      }
      if (e != null && e.referenceType().name().endsWith("$ForwardingNode")) {
        continue;
      }
      while (e != null && out.size() < MAX_ELEMENTS) {
        out.put(field(e, "key"), field(e, "val"));
        e = ref(e, "next");
      }
    }
  }

  private String builderText(ObjectReference o, ReferenceType type) {
    ArrayReference value = (ArrayReference) ref(o, "value");
    int count = intField(o, "count");
    Value coderV = field(o, "coder");
    if (value == null || count < 0) {
      return null;
    }
    boolean utf16 = coderV instanceof ByteValue b && b.value() == 1;
    int bytes = Math.min(value.length(), utf16 ? count * 2 : count);
    List<Value> raw = bytes == 0 ? List.of() : value.getValues(0, bytes);
    StringBuilder sb = new StringBuilder();
    if (utf16) {
      for (int i = 0; i + 1 < raw.size() && sb.length() < MAX_STRING_CHARS; i += 2) {
        int lo = ((ByteValue) raw.get(i)).value() & 0xff;
        int hi = ((ByteValue) raw.get(i + 1)).value() & 0xff;
        sb.append((char) (lo | hi << 8)); // little-endian (x86-64, Apple silicon)
      }
    } else {
      for (int i = 0; i < raw.size() && sb.length() < MAX_STRING_CHARS; i++) {
        sb.append((char) (((ByteValue) raw.get(i)).value() & 0xff));
      }
    }
    return sb.toString();
  }

  private void arrayPrefix(ObjectReference o, String field, int size, List<Value> out) {
    ArrayReference a = (ArrayReference) ref(o, field);
    if (a == null || size <= 0) {
      return;
    }
    int n = Math.min(Math.min(size, a.length()), MAX_ELEMENTS);
    out.addAll(a.getValues(0, n));
  }

  private static boolean isSubclassOf(ReferenceType t, String name) {
    if (t instanceof ClassType c) {
      for (ClassType k = c; k != null; k = k.superclass()) {
        if (k.name().equals(name)) {
          return true;
        }
      }
    }
    return false;
  }

  private static Value field(ObjectReference o, String name) {
    Field f = o.referenceType().fieldByName(name);
    return f == null ? null : o.getValue(f);
  }

  private static ObjectReference ref(ObjectReference o, String name) {
    return field(o, name) instanceof ObjectReference r ? r : null;
  }

  private static int intField(ObjectReference o, String name) {
    return field(o, name) instanceof IntegerValue i ? i.value() : -1;
  }

  private static int intFieldOr(ObjectReference o, String name, int def) {
    int v = intField(o, name);
    return v < 0 ? def : v;
  }
}
