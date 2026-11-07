# registry / debug

Debug-mode items (J20): code with one hidden bug, the symptom a user would report, JUnit tests
that fail on the bug and pass on the fix, hints, an explanation and a fixed version. Debug mode
(src/modes) puts `files/buggy` and `files/tests` on a board and judges the board's code against
the registry's copy of the tests.

| Id                         | Bug kind                | Topic       | Level |
| -------------------------- | ----------------------- | ----------- | ----- |
| `debug.parking-npe`        | npe                     | core        | 1     |
| `debug.admin-check`        | string-identity         | core        | 1     |
| `debug.price-lookup`       | equals-hashcode         | oop         | 2     |
| `debug.session-cleanup`    | concurrent-modification | collections | 2     |
| `debug.stock-tie`          | integer-cache           | core        | 2     |
| `debug.overbooked-seats`   | race-condition          | concurrency | 2     |
| `debug.bank-deadlock`      | deadlock                | concurrency | 3     |
| `debug.session-leak`       | memory-leak             | jvm         | 3     |
| `debug.discount-singleton` | wrong-pattern           | patterns    | 3     |
| `debug.cart-mutable-key`   | mutable-key             | collections | 3     |

## Folder layout

```
entry.ts                         defineDebugItem({...}) with files('buggy'|'tests'|'solution')
files/buggy/<pkg>/*.java         the code the board starts with (no test files)
files/tests/<pkg>/*Test.java     JUnit 5: at least one fails on buggy, all pass on the fix
files/solution/<pkg>/*.java      only the files the fix changes (replaced by path)
```

## Tests

- `app/debug.catalog.test.ts` (no runner): 10 items covering every `BUG_KINDS` value; code and
  fix parse; solution files replace existing files; `related` ids exist.
- `app/debug.runner.test.ts` (needs `JAVALAB_RUNNER_URL`): the buggy code fails a test and the
  fix passes all. The deadlock and race items are probabilistic by nature: workers are daemon
  threads (a deadlocked worker cannot keep the test JVM alive) and the race test runs 30 rounds.

## Writing one

Keep it short and realistic (not shapes or animals), one bug, a symptom in the words of a bug
report, two hints that point without giving the fix, and an explanation of the mechanism. The
browser parser must parse every file (no nested types referenced from other top-level types).
