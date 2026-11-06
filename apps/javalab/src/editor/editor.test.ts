import { describe, expect, it } from 'vitest';
import {
  buildFileTree,
  declaredPackage,
  decorationsFor,
  errorCounts,
  formatJava,
  markersFor,
  maskJava,
  newFileContent,
  normalizeNewPath,
  pathProblem,
  renameTypeInFile,
  setPackage,
  toggleBreakpoint,
} from './index';

describe('java text helpers', () => {
  it('masks comments and literals but keeps offsets and newlines', () => {
    const src = 'int a = 1; // Spot\nString s = "Spot"; /* Spot\n */ char c = \'}\';';
    const m = maskJava(src);
    expect(m).toHaveLength(src.length);
    expect(m).not.toContain('Spot');
    expect(m.split('\n')).toHaveLength(3);
    expect(m).not.toContain('}');
  });

  it('masks text blocks', () => {
    expect(maskJava('String t = """\n  Spot {\n  """;')).not.toMatch(/Spot|\{/);
  });

  it('renames a type in code only', () => {
    const src = [
      'public class Spot { // Spot',
      '  Spot() {}',
      '  Spot copy() { return new Spot(); }',
      '  String n = "Spot"; SpotType t; a.Spot q;',
      '}',
    ].join('\n');
    expect(renameTypeInFile(src, 'Spot', 'ParkingSpot')).toBe(
      [
        'public class ParkingSpot { // Spot',
        '  ParkingSpot() {}',
        '  ParkingSpot copy() { return new ParkingSpot(); }',
        '  String n = "Spot"; SpotType t; a.Spot q;',
        '}',
      ].join('\n'),
    );
  });

  it('sets, adds and removes the package line', () => {
    expect(setPackage('package a.b;\n\nclass X {}\n', 'c')).toBe('package c;\n\nclass X {}\n');
    expect(setPackage('class X {}\n', 'c')).toBe('package c;\n\nclass X {}\n');
    expect(setPackage('package a;\n\nclass X {}\n', '')).toBe('class X {}\n');
    expect(declaredPackage('// x\npackage a . b ;\n')).toBe('a.b');
  });
});

describe('paths', () => {
  it('normalizes what users type', () => {
    expect(normalizeNewPath('Spot')).toBe('Spot.java');
    expect(normalizeNewPath('Spot.java', 'parking')).toBe('parking/Spot.java');
    expect(normalizeNewPath('parking.model.Spot')).toBe('parking/model/Spot.java');
    expect(normalizeNewPath(' /parking/Spot ')).toBe('parking/Spot.java');
  });

  it('explains bad and duplicate paths', () => {
    expect(pathProblem('Parking/Spot.java', [])).toMatch(/lower-case package folders/);
    expect(pathProblem('a/B.java', ['a/B.java'])).toBe('A file "a/B.java" already exists');
    expect(pathProblem('a/B.java', [])).toBeNull();
  });

  it('starts new files with a package and a class', () => {
    expect(newFileContent('parking/Spot.java')).toBe(
      'package parking;\n\npublic class Spot {\n}\n',
    );
    expect(newFileContent('Main.java')).toBe('public class Main {\n}\n');
  });

  it('builds a package tree, folders first', () => {
    const t = buildFileTree(
      ['Main.java', 'parking/Lot.java', 'parking/model/Spot.java', 'parking/Floor.java'].map(
        (path) => ({ path }),
      ),
    );
    expect(t.files.map((f) => f.name)).toEqual(['Main.java']);
    const parking = t.folders[0]!;
    expect(parking.path).toBe('parking');
    expect(parking.files.map((f) => f.name)).toEqual(['Floor.java', 'Lot.java']);
    expect(parking.folders[0]!.files[0]!.path).toBe('parking/model/Spot.java');
  });
});

describe('formatJava', () => {
  const messy = [
    'package a;',
    '',
    '',
    '',
    'public class A {   ',
    'int x;',
    '\t/**',
    '\t* Doc {',
    '\t*/',
    '  void f(int y) {',
    'if (y > 0) {',
    '    System.out.println("}{");',
    '} else {',
    'String t = """',
    '   keep {  ',
    '  """;',
    '}',
    'call(1,',
    '2);',
    '      }',
    '}',
  ].join('\n');
  const expected = [
    'package a;',
    '',
    'public class A {',
    '    int x;',
    '    /**',
    '     * Doc {',
    '     */',
    '    void f(int y) {',
    '        if (y > 0) {',
    '            System.out.println("}{");',
    '        } else {',
    '            String t = """',
    '   keep {  ',
    '  """;',
    '        }',
    '        call(1,',
    '            2);',
    '    }',
    '}',
    '',
  ].join('\n');

  it('re-indents by brackets and leaves comments, strings and text blocks alone', () => {
    expect(formatJava(messy)).toBe(expected);
  });
  it('is idempotent', () => {
    expect(formatJava(expected)).toBe(expected);
  });
});

describe('markers and decorations', () => {
  const diag = {
    file: 'A.java',
    range: { startLine: 2, startColumn: 3, endLine: 2, endColumn: 3 },
    severity: 'error' as const,
    message: 'boom',
    source: 'parser' as const,
  };

  it('maps diagnostics of one file to markers (empty ranges widened)', () => {
    expect(markersFor([diag, { ...diag, file: 'B.java' }], 'A.java')).toEqual([
      {
        severity: 'error',
        message: 'boom',
        source: 'parser',
        startLineNumber: 2,
        startColumn: 3,
        endLineNumber: 2,
        endColumn: 4,
      },
    ]);
    expect(errorCounts([diag, diag, { ...diag, severity: 'warning' }])).toEqual({ 'A.java': 2 });
  });

  it('draws breakpoints and the current step line', () => {
    expect(
      decorationsFor(
        'A.java',
        [
          { file: 'A.java', line: 3 },
          { file: 'B.java', line: 1 },
        ],
        {
          file: 'A.java',
          line: 5,
        },
      ),
    ).toEqual([
      { line: 3, kind: 'breakpoint' },
      { line: 5, kind: 'current-line' },
    ]);
  });

  it('toggles breakpoints, kept sorted', () => {
    const a = toggleBreakpoint([], 'B.java', 2);
    const b = toggleBreakpoint(a, 'A.java', 9);
    expect(b).toEqual([
      { file: 'A.java', line: 9 },
      { file: 'B.java', line: 2 },
    ]);
    expect(toggleBreakpoint(b, 'A.java', 9)).toEqual([{ file: 'B.java', line: 2 }]);
  });
});
