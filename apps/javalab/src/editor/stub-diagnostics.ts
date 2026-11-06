/**
 * TEMPORARY (J04): quick, regex-based checks so the editor shows real-looking errors before the
 * parser exists. J05's model module produces proper diagnostics in the CodeModel and the app
 * switches to those; delete this file then.
 *
 * Reports:
 * - a public top-level type whose name differs from its file name;
 * - "cannot find symbol" for a capitalised type name used in a type position (`new X`,
 *   `extends X`, `implements X`, `X name`, generics) that is not declared on the board, not
 *   imported and not a common java.lang type.
 */
import type { Diagnostic, SourceFile } from '@/core';
import { maskJava, positionAt } from './java-text';
import { typeNameOf } from './paths';

/** java.lang and annotation types usable without an import. */
const JAVA_LANG = new Set(
  (
    'Object String StringBuilder StringBuffer CharSequence Integer Long Short Byte Double Float ' +
    'Character Boolean Number Void Math StrictMath System Runtime Process Thread ThreadLocal ' +
    'InheritableThreadLocal Runnable Iterable Comparable AutoCloseable Cloneable Enum Record ' +
    'Class ClassLoader Throwable Exception RuntimeException Error AssertionError ' +
    'IllegalArgumentException IllegalStateException NullPointerException ' +
    'UnsupportedOperationException IndexOutOfBoundsException ArrayIndexOutOfBoundsException ' +
    'StringIndexOutOfBoundsException ArithmeticException ClassCastException NumberFormatException ' +
    'InterruptedException CloneNotSupportedException ReflectiveOperationException ' +
    'ClassNotFoundException NegativeArraySizeException ArrayStoreException SecurityException ' +
    'StackOverflowError OutOfMemoryError ExceptionInInitializerError Override Deprecated ' +
    'FunctionalInterface SuppressWarnings SafeVarargs MatchException'
  ).split(' '),
);

const TYPE_EXPR = String.raw`[A-Z][\w$]*(?:\s*<[^;{}()=]*>)?(?:\s*\[\s*\])*`;
const TYPE_POSITIONS: RegExp[] = [
  new RegExp(String.raw`\bnew\s+(${TYPE_EXPR})`, 'g'),
  new RegExp(
    String.raw`\b(?:extends|implements|throws|permits)\s+((?:${TYPE_EXPR})(?:\s*,\s*${TYPE_EXPR})*)`,
    'g',
  ),
  // `Type name =`, `Type name;`, `Type name)`, `Type name(`, `Type name,`, `Type name:`
  new RegExp(String.raw`(?<![\w$.])(${TYPE_EXPR})\s+[a-z_$][\w$]*\s*[=;,():]`, 'g'),
];

export function stubDiagnostics(files: readonly SourceFile[]): Diagnostic[] {
  const masked = files.map((f) => ({ file: f, code: maskJava(f.content) }));
  const declared = new Set<string>();
  for (const { code } of masked) {
    for (const m of code.matchAll(/\b(?:class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/g)) {
      declared.add(m[1]!);
    }
  }
  const out: Diagnostic[] = [];
  for (const { file, code } of masked) {
    const at = (offset: number, length: number, message: string): Diagnostic => {
      const s = positionAt(file.content, offset);
      return {
        file: file.path,
        range: {
          startLine: s.line,
          startColumn: s.column,
          endLine: s.line,
          endColumn: s.column + length,
        },
        severity: 'error',
        message,
        source: 'parser',
      };
    };

    const publicType =
      /^(?:public\s+)(?:(?:abstract|final|sealed|non-sealed|static|strictfp)\s+)*(?:class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/m.exec(
        code,
      );
    const expected = typeNameOf(file.path);
    if (publicType && publicType[1] !== expected) {
      const name = publicType[1]!;
      const offset = publicType.index + publicType[0].length - name.length;
      out.push(
        at(
          offset,
          name.length,
          `class ${name} is public, should be declared in a file named ${name}.java`,
        ),
      );
    }

    const imported = new Set<string>();
    let wildcard = false;
    for (const m of code.matchAll(/^\s*import\s+(static\s+)?([\w$.]+)(\.\*)?\s*;/gm)) {
      if (m[3]) wildcard = true;
      else imported.add(m[2]!.slice(m[2]!.lastIndexOf('.') + 1));
    }
    if (wildcard) continue; // can't know what a wildcard import brings in

    const seen = new Set<number>();
    for (const re of TYPE_POSITIONS) {
      re.lastIndex = 0;
      for (const m of code.matchAll(re)) {
        const group = m[1]!;
        const groupStart = m.index + m[0].indexOf(group);
        for (const n of group.matchAll(/(?<![\w$.])[A-Z][\w$]*/g)) {
          const name = n[0];
          const offset = groupStart + n.index;
          if (seen.has(offset)) continue;
          seen.add(offset);
          if (/^[A-Z][A-Z0-9]?$/.test(name)) continue; // type parameters: T, K, V, E2
          if (declared.has(name) || imported.has(name) || JAVA_LANG.has(name)) continue;
          out.push(at(offset, name.length, `cannot find symbol: class ${name}`));
        }
      }
    }
  }
  return out;
}
