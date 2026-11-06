# rules

Rule engine over the CodeModel, pattern detection, findings (J14).

- **Depends on:** core, model, registry.
- **Public API:** `index.ts` only.
- **Status:** Live. Pure TS (no React). The app runs `reviewModel` on every CodeModel change
  (`BoardModelProvider`), the Findings tab and the class diagram read the result.
- **Built in:** J14.

## Public API

| Export                                                                | Use                                                                                                                                                                                                                          |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reviewModel(model, rules?) → Review`                                 | Findings + pattern matches + rule errors. Empty model → `EMPTY_REVIEW`.                                                                                                                                                      |
| `runRules(model, rules = registry.rules()) → { findings, errors }`    | Runs every rule; validates each finding with `FindingSchema`; a rule that throws or returns a malformed finding goes to `errors` and the rest still run. Sorted by `compareFindings` (error → warn → info, then file, line). |
| `errorFindings(findings)`                                             | Error-level findings (the LLD rubric's `rules:no-errors`).                                                                                                                                                                   |
| `findingLines(findings)`                                              | `path:line` per finding (the format of `Rule.fixtures.expect`).                                                                                                                                                              |
| `detectPatterns(model) → PatternMatch[]`                              | Structural pattern detection, best first, score ≥ `MIN_SCORE` (0.35).                                                                                                                                                        |
| `PATTERN_ROLES`, `PATTERN_NAMES`, `DETECTED_PATTERNS`, `confidenceOf` | Role names per pattern (fixed order = overlay colours).                                                                                                                                                                      |

## Rules

The rules themselves are registry entries (`src/registry/rules/<slug>/entry.ts`, helpers in
`rule-kit.ts`), each with `files/failing` and `files/passing` Java fixtures and the exact
`path:line` findings the failing one gives. `rules.test.ts` runs every registry rule on its
fixtures, so **adding a rule folder is all it takes** (see "Add a review rule" in the spec).

| Rule                                 | Severity | How it decides (CodeModel + body facts)                                                                                                                                                                                                                                                     |
| ------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| switch-on-type (OCP)                 | warn     | A `switch` with ≥ 2 type patterns, or ≥ 2 case labels when the selector ends in type/kind/category or the labels are constants of a board enum named `*Type/*Kind/*Category`; an if/else-if chain of ≥ 2 `instanceof`, or of `==`/`equals` on such a selector. Suggests `pattern.strategy`. |
| god-class (SRP)                      | warn     | ≥ 6 stateful methods falling into ≥ 3 groups that share no field and don't call each other (LCOM4; accessors, Object methods and `main` ignored), or > 20 methods, > 15 fields, ≥ 8 dependencies (enums, records and exceptions not counted, J15).                                          |
| refused-bequest (LSP)                | warn     | An override (same name + arity in a board supertype) that throws `UnsupportedOperationException`, or is empty while the parent's method has a body.                                                                                                                                         |
| fat-interface (ISP)                  | warn     | An interface with ≥ 3 abstract methods where some implementer leaves ≥ 2 of them trivial (empty, `return 0/null`, a throw).                                                                                                                                                                 |
| new-in-high-level (DIP)              | warn     | A `*Service/*Controller/*Manager/*UseCase/*Facade/*Handler/…` creating with `new` (field initializer or method) a board class that implements a board abstraction or is named `*Repository/*Client/*Gateway/*Mailer/…`. `main` is a composition root and ignored.                           |
| public-mutable-field (encapsulation) | warn     | Public non-final fields; non-private methods returning an instance field that is a JDK collection, map or array.                                                                                                                                                                            |
| equals-without-hashcode (java)       | error    | `equals(x)` without `hashCode()` or the reverse.                                                                                                                                                                                                                                            |
| mutable-static-state (java)          | warn     | A static non-final field, or a static final JDK collection, written by an instance method.                                                                                                                                                                                                  |
| unsafe-singleton (java)              | error    | All constructors private, a static self-typed field lazily assigned (`if (f == null)`) in a static accessor that is not `synchronized`; with a `synchronized` block but a non-`volatile` field it reports broken double-checked locking.                                                    |
| inheritance-for-reuse (oop)          | info     | A leaf class > 3 levels deep in board classes; a class extending a JDK collection; a subclass of a concrete board class with ≥ 4 methods that overrides none and calls ≤ 1.                                                                                                                 |
| anemic-domain (oop)                  | info     | A class (not `*Dto/*Request/*Event/*Config/…`) with ≥ 2 fields whose methods are all getters/setters, and another type that calls its getters and setters (or ≥ 3 of them).                                                                                                                 |
| catch-all-exception (java)           | warn     | `catch (Exception/Throwable/RuntimeException …)` with no `throw` in the block.                                                                                                                                                                                                              |

## Pattern detection (`patterns.ts`)

A heuristic on structure only; every match has `score` (0..1), `confidence` (high ≥ 0.8, medium
≥ 0.55, low), `roles` (fqn → role) and `evidence` (plain sentences), and the UI labels it.

| Pattern   | Signals                                                                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strategy  | An interface/abstract type with ≥ 2 concrete implementations held in a field of another class (+ that class calls it, + it is passed in, + it is an interface).                                                           |
| State     | As Strategy, but the implementations switch the context to another state (create a sibling or call `context.setState`), or the context has a state setter and the type is named `*State`. Takes precedence over Strategy. |
| Observer  | A class with a list of a board interface (or a `*Listener` type), a method that registers one, a method that calls them.                                                                                                  |
| Singleton | Private constructors + a static self-typed field (also in a nested Holder) + a static accessor; or an enum with a single `INSTANCE`.                                                                                      |
| Decorator | A class that implements an abstraction and holds one, passed in, and forwards same-named calls. (If it creates the wrapped object itself it says "closer to a Proxy".)                                                    |
| Factory   | A method returning an abstraction that creates ≥ 2 of its subtypes (or 1 when named like a factory); Factory Method: an abstract creator method overridden by subclasses that create products.                            |
| Builder   | ≥ 2 fluent setters returning the builder + a method that creates the product (+ product built from the builder).                                                                                                          |

Fixtures: `fixtures/patterns.ts` (one program per pattern + look-alikes that must not match).
