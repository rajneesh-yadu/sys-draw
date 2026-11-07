# JavaLab — Curriculum

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## Curriculum

Content ships as registry entries in five tracks plus patterns and LLD problems; each item is one folder, so content sessions can add them a batch at a time.

**Core Java and OOP lessons**

| Track       | Lessons (each with code, trace, narration, predict-the-output quiz)                                                                                                                                                                                                                                                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core        | Primitives vs references, stack vs heap, pass-by-value (incl. references), String immutability and the String pool, `==` vs `equals`, autoboxing and the Integer cache, `static` vs instance, `final`, initialization order, exceptions and `finally`, checked vs unchecked                                                                                                                   |
| OOP         | Classes and objects, encapsulation, inheritance and constructor chaining, polymorphism (overloading vs overriding, dynamic dispatch), abstraction (abstract class vs interface, default methods), composition over inheritance, `equals`/`hashCode`/`compareTo` contracts, immutability, inner/anonymous/static nested classes, SOLID (one lesson per principle with a before/after refactor) |
| Collections | ArrayList vs LinkedList, HashMap internals (hashing, buckets, resize, treeify), HashSet, LinkedHashMap and LRU, TreeMap, PriorityQueue, ArrayDeque, fail-fast iterators and ConcurrentModificationException, Comparable vs Comparator, generics and type erasure, wildcards (PECS)                                                                                                            |
| Concurrency | Threads and states, `synchronized` and monitors, race conditions, `volatile` and visibility, happens-before, deadlock and lock ordering, `wait`/`notify`, ReentrantLock and conditions, ExecutorService, CompletableFuture, ConcurrentHashMap, atomics, virtual threads (Java 21), producer-consumer                                                                                          |
| JVM         | Memory areas, class loading and initialization, GC basics and generations, JIT, bytecode basics, memory leaks (static collections, listeners)                                                                                                                                                                                                                                                 |
| Modern Java | Lambdas and functional interfaces, streams (lazy evaluation shown in the trace), Optional, records, sealed classes, switch and pattern matching, text blocks                                                                                                                                                                                                                                  |

Status: **Core** shipped in J16 and **Collections** in J17a (11 lessons each; list and authoring
steps in `src/registry/lessons/README.md`). Next: **OOP** (J16b), **Concurrency** (J17b),
**JVM** + **Modern Java** (J17c; JVM topics that can't be traced use authored step animations
labelled "illustration").

**Design patterns**

Status: **creational (5) and structural (7)** shipped in J18a, plus a Refactor exercise for the
Strategy seed. Next: behavioral (J18b), principles + microservice-java (J18c). Folder layout and
the completeness tests: `src/registry/patterns/README.md`.

- **Creational (5):** Singleton (incl. thread-safe, Bill Pugh holder, enum variants), Factory Method, Abstract Factory, Builder, Prototype.
- **Structural (7):** Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy.
- **Behavioral (11):** Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor, Interpreter.
- **Principles and app-level:** SOLID, DRY/KISS/YAGNI, dependency injection (build a tiny DI container), Repository, DTO and mapper, Null Object, Specification, MVC, layered vs hexagonal (ports and adapters).
- **Microservice patterns, Java side:** circuit breaker, retry with exponential backoff and jitter, bulkhead, rate limiter (token bucket), idempotency key, transactional outbox, saga orchestrator with compensations, event publisher/consumer, CQRS command and query handlers, API client with timeout, health check, cache-aside. Each is implemented from scratch in plain Java first, then mapped to its Spring / Resilience4j equivalent in a note. The architecture-level view of the same patterns lives in SysDraw (M02).

**LLD problems (initial set)**

Status: **parking lot** (J15) and **vending machine, logger framework, LRU cache, library
management** (J19a) shipped. Next (J19b): tic-tac-toe / snake and ladder, ATM, elevator, rate
limiter; then J19c (Splitwise, BookMyShow, hotel booking) and J19d (chess, food delivery).
Folder layout and the completeness tests: `src/registry/lld/README.md`.

| Problem                        | Level | Patterns it naturally uses                                                                               |
| ------------------------------ | ----- | -------------------------------------------------------------------------------------------------------- |
| Parking lot                    | 2     | Strategy (pricing), Factory (spots/vehicles), Singleton (debate), Observer (display board), State (spot) |
| Vending machine                | 2     | State                                                                                                    |
| Logger framework               | 2     | Chain of Responsibility, Singleton, Strategy (appenders)                                                 |
| LRU cache                      | 2     | Composition of HashMap + doubly linked list                                                              |
| Library management             | 2     | Repository, Observer (reservations)                                                                      |
| Tic-tac-toe / Snake and ladder | 2     | Strategy (players), Factory                                                                              |
| ATM                            | 3     | State, Chain of Responsibility (cash dispenser)                                                          |
| Elevator system                | 3     | State, Strategy (scheduling), Observer                                                                   |
| Rate limiter (class level)     | 3     | Strategy (token bucket, sliding window), concurrency                                                     |
| Splitwise                      | 3     | Strategy (split types), Factory                                                                          |
| BookMyShow (movie tickets)     | 4     | Concurrency (seat locking), Observer, Facade                                                             |
| Hotel booking                  | 4     | Repository, Strategy (pricing), concurrency                                                              |
| Chess                          | 4     | Strategy/polymorphism (moves), Command (undo)                                                            |
| Food delivery order flow       | 5     | State, Observer, saga-style compensation (links to SysDraw)                                              |

**Java interview question bank:** around 150 short items to start (predict the output, spot the bug, explain the trace), each linked to the lesson that explains it.

> Status (J21): 150 items in `src/registry/quizzes/` (106 predict-output, 14 spot-the-bug, 30 mcq): core 54 and collections 45 linked to all 22 written lessons; OOP 18, concurrency 12, modern 14 and JVM 7 carry `topic` until their lessons exist (J16b, J17b/c should then add `lesson:` links).

## Templates

After the build sessions, all growth is content. Each template below is a complete session prompt once the blanks are filled.

**Add a lesson**

```markdown
TASK — Add lesson: <title> (track <core|oop|collections|concurrency|jvm|modern>, level <1-5>).
Read: apps/javalab/docs/CURRICULUM.md, one lesson folder in the same track as the example.
Build: folder src/registry/lessons/<track>/<id>/ with entry.ts, files/*.java (short, realistic),
trace.json via pnpm javalab:record, narration keyed to step numbers, 2 predict quizzes,
3 interview questions, links to related lessons/patterns.
Done when: it plays in Learn mode and registry tests pass.
```

**Add a design pattern**

```markdown
TASK — Add pattern: <name> (<category>).
Read: src/registry/patterns/strategy/ as the example.
Build: intent, problem, roles, minimal structure code, realistic example + trace, when /
when-not, Java variants, related patterns, interview questions, a Refactor exercise with
tests, and a detection heuristic if feasible.
Done when: it appears in the catalog, the overlay highlights its roles on the example.
```

**Add an LLD problem**

```markdown
TASK — Add LLD problem: <title>, level <1-5>.
Read: apps/javalab/docs/LLD-WORKFLOW.md, src/registry/lld/parking-lot/ as the example.
Build: requirements, clarifying questions with defaults, nine guided step checks, starter
code, visible + hidden JUnit tests, concurrency test if shared state exists, 2 follow-ups
with tests, rubric, 1-2 reference solutions with trade-off notes.
Done when: reference solutions score 100%; starter code compiles and fails the hidden tests.
```

**Add a review rule**

```markdown
TASK — Add rule: <id> (<principle>).
Read: src/rules/README.md, one existing rule.
Build: defineRule with check(CodeModel), explanation, fix hint, suggested pattern,
failing and passing Java fixtures, tests.
Done when: the failing fixture shows exactly the expected findings.
```

**Add a collection/object renderer**

```markdown
TASK — Add renderer for <class name>.
Read: src/views/collections/README.md, renderer.hashmap as the example, runner renderer hints.
Build: defineRenderer entry, component, runner hint for needed internals, a lesson fixture
that exercises it.
Done when: the memory view uses it automatically and "raw fields" toggle still works.
```

**Handoff note (appended to the app's `docs/PROGRESS.md` every session)**

```markdown
## <Session id> — <title> — <date>

Status: done | partial
Changed: <folders/files>
Public APIs added/changed: <signatures>
Registry entries added: <ids>
Tests: <count added>, all passing
Known gaps / follow-ups: <bullets>
Next suggested session: <id>
```
