import { java, type ModelFixture } from './types';

export default {
  name: '09 syntax errors: one diagnostic per broken file with its range',
  files: [
    java('err/A.java', 'package err;', 'public class A {', '    int x', '}'),
    java('err/B.java', 'package err;', 'public class B {', '    void f() { g(; }', '}'),
    java('err/C.java', 'package err;', 'public class C {', '    int y = #;', '}'),
    java('err/D.java', 'package err;', 'public class D {'),
    java('err/Ok.java', 'package err;', 'public class Ok { A a; }'),
  ],
  types: { 'err.Ok': { kind: 'class', fields: ['~a: A'] } },
  relations: [],
  diagnostics: [
    "err/A.java:3:5 Syntax error on 'int'",
    "err/B.java:3:18 Syntax error: expected ')' but found ';'",
    "err/C.java:3:13 Illegal character '#'",
    "err/D.java:2:16 Syntax error: expected '}' but found end of file",
    'err/Ok.java:2:19 cannot find symbol: class A',
  ],
} satisfies ModelFixture;
