package javalab.runner.trace;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import javalab.runner.Json;

/**
 * Builds the {@code steps} array with the diff rules of apps/javalab/src/core/schemas/trace.ts.
 *
 * <p>It keeps the state a player would have after replaying every step (heap, one stack per
 * thread, the thread list) and emits only what changed. Every {@link #SNAPSHOT_INTERVAL} steps it
 * writes that whole state as a snapshot. Snapshots are built from this replayed state, never read
 * fresh from the JVM, so seeking to a snapshot and stepping forward to it always agree.
 */
final class TraceRecorder {
  static final int SNAPSHOT_INTERVAL = 500;

  /** One step to emit. {@code frames} null = this thread's stack is unchanged. */
  record Draft(
      String event,
      int threadId,
      String file,
      int line,
      ArrayNode frames,
      ObjectNode returnValue,
      String lock,
      String note) {}

  private final ArrayNode steps = Json.NODES.arrayNode();
  private final Map<String, ObjectNode> heap = new LinkedHashMap<>();
  private final Map<Integer, ArrayNode> stacks = new TreeMap<>();
  private ArrayNode threads;
  private final StringBuilder stdout = new StringBuilder();

  /** The replayed heap (read by the walker to decide what can stay unchanged). */
  Map<String, ObjectNode> heap() {
    return heap;
  }

  int size() {
    return steps.size();
  }

  ArrayNode steps() {
    return steps;
  }

  String stdout() {
    return stdout.toString();
  }

  ArrayNode threads() {
    return threads;
  }

  ArrayNode stackOf(int threadId) {
    return stacks.get(threadId);
  }

  /**
   * Emits drafts in order. The first one carries the heap changes, the new thread list (if it
   * changed) and new output, so they are in place before anything that refers to them.
   *
   * @param walked objects read for this event (unchanged ones are dropped)
   * @param newThreads the complete thread list now, or null if not re-read
   */
  void emit(List<Draft> drafts, Map<String, ObjectNode> walked, ArrayNode newThreads, String out) {
    if (drafts.isEmpty()) {
      // Nothing to show: still absorb state so the next step's diff is right.
      if (!walked.isEmpty() || newThreads != null || (out != null && !out.isEmpty())) {
        pendingHeap.putAll(changedObjects(walked));
        heap.putAll(pendingHeap);
        if (newThreads != null && !newThreads.equals(threads)) {
          pendingThreads = newThreads;
          threads = newThreads;
        }
        if (out != null) {
          pendingOut.append(out);
        }
      }
      return;
    }
    Map<String, ObjectNode> delta = new LinkedHashMap<>(pendingHeap);
    delta.putAll(changedObjects(walked));
    pendingHeap.clear();
    ArrayNode threadsNow = threads;
    boolean threadsChanged = pendingThreads != null;
    if (newThreads != null && !newThreads.equals(threads)) {
      threadsNow = newThreads;
      threadsChanged = true;
    }
    pendingThreads = null;
    String outNow = pendingOut + (out == null ? "" : out);
    pendingOut.setLength(0);

    for (int k = 0; k < drafts.size(); k++) {
      Draft d = drafts.get(k);
      boolean first = k == 0;
      if (first) {
        heap.putAll(delta);
        threads = threadsNow;
      }
      ArrayNode framesChange = null;
      if (d.frames() != null) {
        ArrayNode prev = stacks.get(d.threadId());
        if (prev == null || !prev.equals(d.frames())) {
          framesChange = d.frames();
          stacks.put(d.threadId(), d.frames());
        }
      }
      int i = steps.size();
      boolean snapshot = i % SNAPSHOT_INTERVAL == 0;
      ObjectNode s = steps.addObject();
      s.put("i", i);
      s.put("threadId", d.threadId());
      s.put("file", d.file());
      s.put("line", Math.max(1, d.line()));
      s.put("event", d.event());
      if (snapshot) {
        s.put("snapshot", true);
        ArrayNode st = s.putArray("stacks");
        for (Map.Entry<Integer, ArrayNode> e : stacks.entrySet()) {
          ObjectNode one = st.addObject();
          one.put("threadId", e.getKey());
          one.set("frames", e.getValue());
        }
        ObjectNode hc = s.putObject("heapChanges");
        heap.forEach(hc::set);
        s.set("threads", threads == null ? Json.NODES.arrayNode() : threads);
      } else {
        if (framesChange != null) {
          s.set("frames", framesChange);
        }
        if (first && !delta.isEmpty()) {
          ObjectNode hc = s.putObject("heapChanges");
          delta.forEach(hc::set);
        }
        if (first && threadsChanged && threads != null) {
          s.set("threads", threads);
        }
      }
      if (d.returnValue() != null) {
        s.set("returnValue", d.returnValue());
      }
      if (d.lock() != null) {
        s.put("lock", d.lock());
      }
      if (first && !outNow.isEmpty()) {
        s.put("stdoutAppend", outNow);
        stdout.append(outNow);
      }
      if (d.note() != null) {
        s.put("note", d.note());
      }
    }
  }

  private final Map<String, ObjectNode> pendingHeap = new LinkedHashMap<>();
  private ArrayNode pendingThreads;
  private final StringBuilder pendingOut = new StringBuilder();

  private Map<String, ObjectNode> changedObjects(Map<String, ObjectNode> walked) {
    Map<String, ObjectNode> out = new LinkedHashMap<>();
    for (Map.Entry<String, ObjectNode> e : walked.entrySet()) {
      ObjectNode prev = heap.get(e.getKey());
      if (prev == null || !prev.equals(e.getValue())) {
        out.put(e.getKey(), e.getValue());
      }
    }
    return out;
  }

  /** Output that arrived after the last step goes onto the last step. */
  void finish(String tail) {
    String rest = pendingOut + (tail == null ? "" : tail);
    pendingOut.setLength(0);
    if (rest.isEmpty() || steps.isEmpty()) {
      stdout.append(rest);
      return;
    }
    ObjectNode last = (ObjectNode) steps.get(steps.size() - 1);
    String prev = last.has("stdoutAppend") ? last.get("stdoutAppend").asText() : "";
    last.put("stdoutAppend", prev + rest);
    stdout.append(rest);
  }
}
