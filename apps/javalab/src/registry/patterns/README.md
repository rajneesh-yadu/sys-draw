# registry / patterns

Design pattern entries (GoF, principles, Java-side microservice patterns).

- **Depends on:** registry.
- **Public API:** `index.ts` only.
- **Built in:** J03 (Strategy seed), J18a (creational + structural), J18b (behavioral), J18c
  (principles + microservice-java).
- **Registry ids:** `pattern.<id>`.

## Status

| Category                      | Patterns                                                            | Session |
| ----------------------------- | ------------------------------------------------------------------- | ------- |
| Creational                    | singleton, factory-method, abstract-factory, builder, prototype     | J18a    |
| Structural                    | adapter, bridge, composite, decorator, facade, flyweight, proxy     | J18a    |
| Behavioral                    | strategy (J03 seed + J18a refactor exercise); the other 10 are J18b | J18b    |
| Principles, microservice-java | —                                                                   | J18c    |

## A pattern folder

```
<slug>/entry.ts                    definePattern({...})
<slug>/files/structure/<pkg>/      minimal GoF-named code; the structure diagram is drawn from it
<slug>/files/example/<pkg>/        realistic example with a Main (no shapes/animals); recorded
<slug>/files/variants/<name>/<pkg>/  one folder per Java variant (enum singleton, lambdas, ...)
<slug>/files/refactor/starter/     Refactor mode: working code without the pattern
<slug>/files/refactor/keep-green/  JUnit tests of behaviour (pass on starter and solution)
<slug>/files/refactor/goal/        JUnit tests of the new shape (reflection, so they compile
                                   against the starter; at least one fails there)
<slug>/files/refactor/solution/    one refactored version that passes everything
<slug>/trace.json                  `pnpm javalab:record src/registry/patterns/<slug>` (put `{}` first)
```

Keep the refactor's public entry point (a client class such as `Clients`, `Shop`, `Alerts`) the
same in starter and solution so keep-green tests compile against both. `refactor.checks` lists
`rule.<id>` (must report nothing on the solution) or `pattern:<slug>` (must be detected); at
least one check must fail on the starter.

## Completeness tests

- `src/app/patterns.catalog.test.ts` (always runs): the catalog lists per category; per pattern:
  ≥2 roles, ≥2 when / when-not, ≥3 interview Qs, ≥1 related and variant; structure parses with
  ≥2 types and a relation; example has a main, no toy class names, clean variants; the trace
  matches the example, ends `ok`, prints, and draws a sequence diagram (≥3 lifelines, ≥4
  messages); the J14 detector (if one exists for the pattern) finds it in the example with high
  confidence; the refactor exercise exists, its checks hold on the solution, at least one fails
  on the starter, and the solution has no error findings.
- `src/app/patterns.runner.test.ts` (with `JAVALAB_RUNNER_URL`): structure, example and every
  variant compile; refactor starter + all tests compile, keep-green pass, a goal test fails;
  solution passes all.

J18b/J18c add their slugs to `CATALOG` in the catalog test.
