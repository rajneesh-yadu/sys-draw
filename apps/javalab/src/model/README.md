# model

Java source → `CodeModel` (types, relations, diagnostics), parsed in a Web Worker. J07 adds the
code generator that turns diagram edits into minimal text edits (`codegen/`, see below).

- **Depends on:** core. Pure TS (no React); runs in a worker.
- **Public API:** `index.ts` only.
- **Built in:** J05 (parser), J07 (code generator).

## Public API

| Export                                                                                              | Use                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `parseProject(files) → CodeModel`                                                                   | One-shot parse (tests, rule fixtures, scripts).                                                                                                                                            |
| `new ModelSession().update(files) → CodeModel`                                                      | Incremental: re-parses only files whose text changed; a file with a syntax error keeps its last good declarations. Returns fresh objects.                                                  |
| `createModelClient(opts?) → ModelClient`                                                            | Main-thread handle. Worker in the browser (requests coalesce, newest wins); in-thread and synchronous (`sync: true`) when there is no Worker.                                              |
| `EMPTY_MODEL`                                                                                       | Placeholder before the first worker reply.                                                                                                                                                 |
| `parseTypeRef`, `simpleName`, `elementOf`, `TypeRef`                                                | Tiny parser for type text (`Map<String, List<Spot>>[]`), element type of collections/maps/optionals/arrays.                                                                                |
| `editCode(files, edit, { session?, model? }) → EditResult`                                          | J07 code generator: a `DiagramEdit` → minimal text edits → re-parse confirms. `{ ok, label, files, changed, created, model }` or `{ ok: false, reason }`. Never throws for a refused edit. |
| `DiagramEdit`, `MemberRef`, `NewTypeKind`, `ParamSpec`, `DrawnRelationKind`, `DRAWN_RELATION_KINDS` | The edit vocabulary (see "Code generator" below).                                                                                                                                          |
| `applyEdits(src, edits)`, `TextEdit`                                                                | Offset edits `{ start, end, text }`; same-offset inserts keep their order; overlaps throw.                                                                                                 |

The app reads it through `useCodeModel(files)` (`src/app/workspace/code-model.ts`).

## Files

| File                                    | What                                                                                                                                                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `syntax.ts`                             | Runs `java-parser`; turns its first lexing/parsing error into a `Diagnostic`.                                                                                                                                                |
| `cst.ts`                                | Helpers over the Chevrotain CST (children, tokens, ranges, normalised type text).                                                                                                                                            |
| `body.ts`                               | J14: body facts for the review rules (`MethodModel.body`: switches, type-test chains, catches, field uses/writes, lazy init, locks, trivial bodies). See DATA-MODEL.md.                                                      |
| `extract.ts`                            | Per-file pass: types (nested ones as `pkg.Outer$Inner`), fields, method signatures, raw facts.                                                                                                                               |
| `project.ts`                            | Cross-file pass: name resolution, calls/instantiates, relations, semantic diagnostics.                                                                                                                                       |
| `types.ts`                              | `TypeRef` parser and the JDK collection/map tables. `java-lang.ts`: names usable without an import.                                                                                                                          |
| `session.ts`                            | `ModelSession` (per-file cache) and `parseProject`.                                                                                                                                                                          |
| `worker.ts`, `protocol.ts`, `client.ts` | The Web Worker, its messages, and the main-thread client.                                                                                                                                                                    |
| `fixtures/`                             | Ten Java projects with their expected types, relations and diagnostics (`model.test.ts`).                                                                                                                                    |
| `codegen/`                              | J07. `types.ts` (edits), `plan.ts` (one function per op), `locate.ts` (CST positions of a type's clauses, braces, members, modifiers), `imports.ts`, `text.ts` (edits, indentation, block removal), `index.ts` (`editCode`). |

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
arrays, `'0..1'` for `Optional`. A **composed** collection whose elements are created with `new` and
added in a constructor is never empty, so it is `'1..*'` (J07, the J-F2 check). Label = field name. Record components are always associations.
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

## Code generator (J07)

`editCode` plans the edit against the current model and a **fresh CST of each file it touches**
(exact offsets), applies minimal text edits (never a whole-file rewrite), parses the touched files,
re-parses the board (the session cache makes this cheap) and checks the edit landed (e.g. the
relation now exists). Anything else is refused with a reason; files with a syntax error are not
edited.

| Edit                                                  | Code                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add-type` (class, abstract, interface, enum, record) | New file `pkg/Name.java` with `package` line and an empty public type.                                                                                                                                                                                                                                                                                                                  |
| `add-field`                                           | After the last field (else first in the body), `private` by default, imports added (board types, `java.util`). Records: a new component; interfaces: a constant `= default`; `static final` gets `= default`. Enums: after the constants, adding `;` if needed.                                                                                                                         |
| `add-method`                                          | After the last method/constructor, blank line before; body returns a default value. Name = type name → constructor. Interface: abstract, `default`, `static` or `private`. `abstract` only in abstract classes.                                                                                                                                                                         |
| `rename-member`                                       | Declaration + unqualified and `this.` uses in the type (locals/params of that name are renamed too, which keeps meaning). Methods: calls in the type, unless overloaded. Not other files. Constructors: rename the class instead.                                                                                                                                                       |
| `delete-member`                                       | Whole declaration lines + comment lines right above; one declarator of `int a, b;`; a record component or enum constant with its comma.                                                                                                                                                                                                                                                 |
| `set-modifiers`                                       | Replaces/removes/inserts keywords in canonical order after annotations. Refused for interface members, record components, enum constants and `int a, b;`.                                                                                                                                                                                                                               |
| `add-relation` inheritance / realization              | ` extends X` after the name/type params (before `implements`), or `, X` appended; interface→interface is `extends`. Stubs (`@Override`, default return) for abstract methods not yet implemented (matched by name + arity) unless the class is abstract. Generic parents get `<Object>`. Refused: second superclass, final/enum/record parent, cycles, sealed parent without `permits`. |
| `add-relation` composition                            | One: `private final T t = new T(defaults…);` (refused for interfaces, abstract types, enums, self). Many: `private final List<T> ts = new ArrayList<>();`.                                                                                                                                                                                                                              |
| `add-relation` aggregation                            | One: field + `setT(T t) { this.t = t; }`. Many: list field + `addT(T t) { ts.add(t); }`.                                                                                                                                                                                                                                                                                                |
| `add-relation` association                            | `private T t;` / `private List<T> ts;`. Records: a component (records only take associations).                                                                                                                                                                                                                                                                                          |

Field names default to the target's name (plural when many), numbered if taken. Indentation
follows the file (tab or smallest space indent; default 4).

**Limits:** renames don't touch other files (overrides, callers, record accessors elsewhere);
stubs match by name and arity; `List<T>` is the only "many" container generated.
