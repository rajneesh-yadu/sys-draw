# model

Java source → `CodeModel` (types, relations, diagnostics), parsed in a Web Worker. J07 adds the
code generator that turns diagram edits into minimal text edits.

- **Depends on:** core. Pure TS (no React); runs in a worker.
- **Public API:** `index.ts` only.
- **Built in:** J05 (parser), J07 (code generator).

## Public API

| Export                                               | Use                                                                                                                                           |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `parseProject(files) → CodeModel`                    | One-shot parse (tests, rule fixtures, scripts).                                                                                               |
| `new ModelSession().update(files) → CodeModel`       | Incremental: re-parses only files whose text changed; a file with a syntax error keeps its last good declarations. Returns fresh objects.     |
| `createModelClient(opts?) → ModelClient`             | Main-thread handle. Worker in the browser (requests coalesce, newest wins); in-thread and synchronous (`sync: true`) when there is no Worker. |
| `EMPTY_MODEL`                                        | Placeholder before the first worker reply.                                                                                                    |
| `parseTypeRef`, `simpleName`, `elementOf`, `TypeRef` | Tiny parser for type text (`Map<String, List<Spot>>[]`), element type of collections/maps/optionals/arrays.                                   |

The app reads it through `useCodeModel(files)` (`src/app/workspace/code-model.ts`).

## Files

| File                                    | What                                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `syntax.ts`                             | Runs `java-parser`; turns its first lexing/parsing error into a `Diagnostic`.                       |
| `cst.ts`                                | Helpers over the Chevrotain CST (children, tokens, ranges, normalised type text).                   |
| `extract.ts`                            | Per-file pass: types (nested ones as `pkg.Outer$Inner`), fields, method signatures, raw facts.      |
| `project.ts`                            | Cross-file pass: name resolution, calls/instantiates, relations, semantic diagnostics.              |
| `types.ts`                              | `TypeRef` parser and the JDK collection/map tables. `java-lang.ts`: names usable without an import. |
| `session.ts`                            | `ModelSession` (per-file cache) and `parseProject`.                                                 |
| `worker.ts`, `protocol.ts`, `client.ts` | The Web Worker, its messages, and the main-thread client.                                           |
| `fixtures/`                             | Ten Java projects with their expected types, relations and diagnostics (`model.test.ts`).           |

## Conventions in the CodeModel it produces

- **Ranges** are 1-based and end on the last character (inclusive). The editor adds 1 for Monaco.
- **Kinds:** interface/enum/record keep their kind; a class is `sealed` if sealed (even when also
  abstract), else `abstract` if abstract, else `class`. Modifiers always list everything.
- **Supertypes:** `extends`/`implements`/`permits` hold the FQN when the type is on the board, else
  the text as written (`Comparable<Shape>`). Like `Class.getInterfaces()`, an interface's
  superinterfaces are in `implements` and its `extends` is unset.
- **Members:** constructors are methods named after the type with `returns: ''`. Record
  components are `private final` fields (the canonical/compact constructor takes them as params;
  implicit accessors are not listed). Enum constants are `public static final` fields of the enum
  type. Interface members default to `public`, interface fields to `static final`.
- **calls** are `Owner.method`: owner FQN for board types (the declaring type, found up the
  hierarchy), the simple type name for JDK types (`List.get`), the receiver text when its type is
  unknown (`x.on`, `System.out.println`), or just the method name. Collection element methods
  (`get`, `poll`, …) carry the element type on, so `floors.get(0).freeSpot()` resolves.
- **instantiates:** FQN for board types, else as written (`ArrayList`).

## Relation rules

| Code                                                                                       | Relation                                        |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `extends` (class→class, interface→interface)                                               | inheritance                                     |
| `implements`                                                                               | realization                                     |
| Field of board type T                                                                      | association                                     |
| …assigned from a parameter (`this.f = p`), or a collection filled from params (`f.add(p)`) | aggregation                                     |
| …created with `new` inside the owner and never returned by a non-private method            | composition                                     |
| Parameter, return, local, catch and `new` types; static call targets                       | dependency (if nothing stronger links the pair) |

Multiplicity `to`: `'1'` for a plain field, `'0..*'` for collections, maps (the value type) and
arrays, `'0..1'` for `Optional`. Label = field name. Record components are always associations.
Enum constants make no relations. Only board types get relations.

## Diagnostics

- Syntax: one per file (java-parser stops at the first error), at the offending token.
- `cannot find symbol: class X` for a capitalised name in a type position that is not on the
  board, imported, in java.lang or a type parameter. A wildcard import of a non-board package
  turns this check off for that file. Not run on files with a syntax error.
- Public top-level type vs file name; duplicate FQNs (the later file's type is dropped).

## Limits (best effort by design)

- Block scopes are flattened per method (shadowed locals of different types can confuse calls).
- Overloads: the first method with a name gives the return type. Lambda parameters are untyped.
- Generic type variables are not substituted (a `Box<Spot>.get()` result is `T`).
- Local and anonymous classes are not types in the model; their bodies count for the enclosing method.
