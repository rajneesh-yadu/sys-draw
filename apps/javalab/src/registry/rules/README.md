# registry / rules

Design review rules on the CodeModel, each with a passing and a failing Java fixture.

- **Depends on:** registry (core types only).
- **Public API:** `index.ts` only.
- **Status:** 12 rules (J14), listed with how they decide in `src/rules/README.md`.
- **Built in:** J03 (stub), J14.
- **Registry ids:** `rule.<id>`.

## A rule folder

```
<slug>/entry.ts            defineRule({ id, title, severity, principle, check, explain, fixHint,
                           suggestPattern?, fixtures: ruleFixtures(globFailing, globPassing, expect) })
<slug>/files/failing/**    Java that must give exactly `expect` ('path:line' of each finding)
<slug>/files/passing/**    Java that must give no finding of this rule (and parse cleanly)
```

`check(model)` is pure and reads only the CodeModel (signatures, relations and the J14 body facts
`MethodModel.body`, `FieldModel.volatile`). Shared helpers live in `rule-kit.ts` (not an entry):
`reporter`, `ruleFixtures`, `accessorOf`, `overridden`, `allSupertypes`, `subtypesOf`,
`headerOf`, `isMutableContainer`, `splitCall`, `list`…

`suggestPattern` must name a pattern that exists in the registry (checked by `registry.test.ts`);
until more patterns land (J18) only `pattern.strategy` is linked, the others describe the fix in
`fixHint`. `src/rules/rules.test.ts` checks every rule's fixtures automatically.
