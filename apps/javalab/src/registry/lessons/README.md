# registry / lessons

Lesson entries, one folder per lesson under `<track>/<id>/` (core, oop, collections, concurrency, jvm, modern).

- **Depends on:** registry.
- **Public API:** `index.ts` only.
- **Status:** Core (J16, 11 lessons) and Collections (J17a, 11 lessons) complete. OOP is J16b;
  Concurrency is J17b; JVM and Modern Java are J17c. Layout and checks: ../README.md.
- **Built in:** J03 (seed), J16–J17 (content).
- **Registry ids:** `lesson.<track>.<id>`; quiz ids `quiz.<id>-01`, `quiz.<id>-02`.

## Core track

| Folder                     | Level | Shows in the trace                                               |
| -------------------------- | ----- | ---------------------------------------------------------------- |
| `primitives-vs-references` | 1     | copied int vs copied reference; two arrows, one Account          |
| `stack-vs-heap`            | 1     | frame pushed/popped; returned object kept, local one collectable |
| `pass-by-value`            | 1     | mutation through a copied reference sticks, reassignment doesn't |
| `static-vs-instance`       | 1     | one static counter in the static band, one `number` per object   |
| `string-pool`              | 2     | literals and `intern()` share a pooled String; `new String` not  |
| `equals-vs-identity`       | 2     | `==` vs an overridden `equals` on two equal Books                |
| `integer-cache`            | 2     | `Integer` 127 shared, 128 not; unboxing                          |
| `final-keyword`            | 2     | final reference, mutable object (ArrayList renderer)             |
| `exceptions-finally`       | 2     | finally runs after the return value is computed, before return   |
| `checked-vs-unchecked`     | 2     | checked vs unchecked throw/catch; state unchanged on failure     |
| `initialization-order`     | 3     | statics once (parent first), then per object: parent, child      |

## Collections track

Recorded with render hints, so the Collections tab draws each structure's internals.

| Folder                     | Level | Shows in the trace                                                       |
| -------------------------- | ----- | ------------------------------------------------------------------------ |
| `arraylist-vs-linkedlist`  | 1     | capacity 0 → 10 → 15; front insert shifts; addFirst relinks nodes        |
| `hashset`                  | 2     | HashMap underneath; Point lookup calls equals, Pixel (no hashCode) never |
| `arraydeque`               | 2     | push wraps head to the last slot; tail wraps to 0; full ring grows       |
| `fail-fast-iterators`      | 2     | modCount runs ahead of the iterator; CME; `it.remove()`, `removeIf`      |
| `comparable-vs-comparator` | 2     | sort calls compareTo; a comparator lambda calls salary()/name()          |
| `hashmap-internals`        | 3     | lazy table, replace, collision, resize 16 → 32, 9 collisions → tree bin  |
| `linkedhashmap-lru`        | 3     | access order moves a read key to the tail; the head is evicted           |
| `treemap`                  | 3     | red-black inserts and a rotation; floor/ceiling/headMap                  |
| `priorityqueue`            | 3     | sift up/down in the heap array; printed order is not sorted              |
| `generics-type-erasure`    | 3     | one runtime ArrayList class; Integer inside List<String>; CCE at cast    |
| `wildcards-pecs`           | 3     | `? super` consumer, `? extends` producer; shallow copy shares Integers   |

`hashset` has an `equals-without-hashcode` error finding on purpose; `src/rules/rules.test.ts`
lists it as intentional. A user subclass of a JDK collection is drawn as a plain object (the
runner sends the user class's own fields), so `linkedhashmap-lru` wraps a LinkedHashMap instead
of extending it.

## Adding a lesson

1. Write `files/<pkg>/*.java` (Java 21, short, one public class per file) and `entry.ts`.
2. Create a placeholder `trace.json` containing `{}`: the registry refuses an entry whose trace
   file is missing, and the recorder loads the registry first.
3. Start the runner (`pnpm runner`) and run `pnpm javalab:record lessons/<track>/<id>`.
4. Key narration to real step numbers. A `line` step shows the state **just before** that line
   runs (so the effect of line 7 is visible at the next step). A quick way to list steps:
   print `i event file:line stdoutAppend` for each step of the new `trace.json`.

Conventions (checked by `src/views/lessons.test.tsx`):

- at least 3 narration entries, 2 predict quizzes and 3 interview questions;
- a `predict-output` quiz without its own `files` asks about the lesson's run: its answer is
  the exact stdout, lines joined with `\n`, without trailing spaces or a final newline;
- the trace replays: every step's memory picture is the same stepping forward or rebuilding from
  scratch, and the memory and console views render at every narrated step;
- each lesson's key claims (which locals share an object, what is collectable, what has printed)
  are asserted at the narrated step, so a re-record that shifts step numbers fails the test.
  Add such a check when you add a lesson.
