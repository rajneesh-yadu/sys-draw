/**
 * Finds the exact text positions the code generator edits: a type's header clauses and braces,
 * its member declarations, their modifier keywords and names. Works on a fresh java-parser CST
 * of one file, so offsets always match the text being edited.
 */
import { images, kid, kids, toks, type CstNode, type IToken } from '../cst';

export type TypeForm = 'class' | 'enum' | 'record' | 'interface';
export type MemberKind = 'field' | 'method' | 'ctor' | 'type' | 'other';

export interface MemberLoc {
  node: CstNode;
  kind: MemberKind;
  start: number;
  /** Exclusive. */
  end: number;
}

export interface TypeLoc {
  node: CstNode;
  form: TypeForm;
  name: string;
  /** Where ` extends X` / ` implements X` go when the clause is missing (after name, type params, record header). */
  headerEnd: number;
  extendsClause: CstNode | undefined;
  implementsClause: CstNode | undefined;
  lcurly: number;
  rcurly: number;
  members: MemberLoc[];
  enumConstants: CstNode[];
  /** End (exclusive) of the enum constant list including a trailing comma; undefined when not an enum. */
  enumConstantsEnd: number | undefined;
  /** The `;` that starts enum body declarations, when present. */
  enumSemicolon: number | undefined;
  recordHeader: CstNode | undefined;
  recordComponents: CstNode[];
}

export const startOf = (n: CstNode) => n.location.startOffset;
/** Exclusive end. */
export const endOf = (n: CstNode) => (n.location.endOffset ?? n.location.startOffset) + 1;

function nameOf(decl: CstNode): string {
  return images(kid(decl, 'typeIdentifier')!)[0] ?? '';
}

function body(decl: CstNode, form: TypeForm): CstNode | undefined {
  const name =
    form === 'class'
      ? 'classBody'
      : form === 'interface'
        ? 'interfaceBody'
        : form === 'enum'
          ? 'enumBody'
          : 'recordBody';
  return kid(decl, name);
}

function classBodyMember(cbd: CstNode): MemberLoc | undefined {
  const member = kid(cbd, 'classMemberDeclaration');
  const pick = (node: CstNode | undefined, kind: MemberKind): MemberLoc | undefined =>
    node ? { node, kind, start: startOf(node), end: endOf(node) } : undefined;
  if (member) {
    return (
      pick(kid(member, 'fieldDeclaration'), 'field') ??
      pick(kid(member, 'methodDeclaration'), 'method') ??
      pick(kid(member, 'classDeclaration'), 'type') ??
      pick(kid(member, 'interfaceDeclaration'), 'type')
    );
  }
  return (
    pick(kid(cbd, 'constructorDeclaration'), 'ctor') ??
    pick(kid(cbd, 'instanceInitializer'), 'other') ??
    pick(kid(cbd, 'staticInitializer'), 'other')
  );
}

function membersOf(decl: CstNode, form: TypeForm): MemberLoc[] {
  const b = body(decl, form);
  const out: MemberLoc[] = [];
  const push = (m: MemberLoc | undefined) => {
    if (m) out.push(m);
  };
  if (form === 'class')
    for (const cbd of kids(b, 'classBodyDeclaration')) push(classBodyMember(cbd));
  if (form === 'enum') {
    for (const cbd of kids(kid(b, 'enumBodyDeclarations'), 'classBodyDeclaration')) {
      push(classBodyMember(cbd));
    }
  }
  if (form === 'record') {
    for (const rbd of kids(b, 'recordBodyDeclaration')) {
      const compact = kid(rbd, 'compactConstructorDeclaration');
      if (compact)
        push({ node: compact, kind: 'ctor', start: startOf(compact), end: endOf(compact) });
      const cbd = kid(rbd, 'classBodyDeclaration');
      if (cbd) push(classBodyMember(cbd));
    }
  }
  if (form === 'interface') {
    for (const imd of kids(b, 'interfaceMemberDeclaration')) {
      const pick = (name: string, kind: MemberKind) => {
        const n = kid(imd, name);
        if (n) push({ node: n, kind, start: startOf(n), end: endOf(n) });
      };
      pick('constantDeclaration', 'field');
      pick('interfaceMethodDeclaration', 'method');
      pick('classDeclaration', 'type');
      pick('interfaceDeclaration', 'type');
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

function toLoc(node: CstNode): TypeLoc | undefined {
  const normal = kid(node, 'normalClassDeclaration');
  const en = kid(node, 'enumDeclaration');
  const rec = kid(node, 'recordDeclaration');
  const iface = kid(node, 'normalInterfaceDeclaration');
  const decl = normal ?? en ?? rec ?? iface;
  if (!decl) return undefined; // annotation interfaces are not edited
  const form: TypeForm = normal ? 'class' : en ? 'enum' : rec ? 'record' : 'interface';
  const b = body(decl, form);
  if (!b) return undefined;
  const lc = toks(b, 'LCurly')[0];
  const rc = toks(b, 'RCurly')[0];
  if (!lc || !rc) return undefined;
  const header = kid(decl, 'recordHeader');
  const after = header ?? kid(decl, 'typeParameters') ?? kid(decl, 'typeIdentifier')!;
  const constList = kid(b, 'enumConstantList');
  const constants = kids(constList, 'enumConstant');
  const trailingComma = toks(b, 'Comma')[0];
  const decls = kid(b, 'enumBodyDeclarations');
  return {
    node,
    form,
    name: nameOf(decl),
    headerEnd: endOf(after),
    extendsClause: kid(decl, 'classExtends') ?? kid(decl, 'interfaceExtends'),
    implementsClause: kid(decl, 'classImplements'),
    lcurly: lc.startOffset,
    rcurly: rc.startOffset,
    members: membersOf(decl, form),
    enumConstants: constants,
    enumConstantsEnd:
      form !== 'enum'
        ? undefined
        : trailingComma
          ? trailingComma.startOffset + 1
          : constList
            ? endOf(constList)
            : lc.startOffset + 1,
    enumSemicolon: decls ? toks(decls, 'Semicolon')[0]?.startOffset : undefined,
    recordHeader: header,
    recordComponents: kids(kid(header, 'recordComponentList'), 'recordComponent'),
  };
}

function typeDeclarationsIn(container: CstNode | undefined, form: TypeForm | 'unit'): CstNode[] {
  if (!container) return [];
  const out: CstNode[] = [];
  const fromMember = (m: CstNode) => {
    for (const n of [...kids(m, 'classDeclaration'), ...kids(m, 'interfaceDeclaration')])
      out.push(n);
  };
  if (form === 'unit') {
    for (const td of kids(kid(container, 'ordinaryCompilationUnit'), 'typeDeclaration'))
      fromMember(td);
    return out;
  }
  const decl =
    kid(container, 'normalClassDeclaration') ??
    kid(container, 'enumDeclaration') ??
    kid(container, 'recordDeclaration') ??
    kid(container, 'normalInterfaceDeclaration');
  if (!decl) return out;
  const b = body(decl, form);
  const cbds = [
    ...kids(b, 'classBodyDeclaration'),
    ...kids(kid(b, 'enumBodyDeclarations'), 'classBodyDeclaration'),
    ...kids(b, 'recordBodyDeclaration').flatMap((r) => kids(r, 'classBodyDeclaration')),
  ];
  for (const cbd of cbds) {
    const m = kid(cbd, 'classMemberDeclaration');
    if (m) fromMember(m);
  }
  for (const imd of kids(b, 'interfaceMemberDeclaration')) fromMember(imd);
  return out;
}

function declName(node: CstNode): string | undefined {
  const decl =
    kid(node, 'normalClassDeclaration') ??
    kid(node, 'enumDeclaration') ??
    kid(node, 'recordDeclaration') ??
    kid(node, 'normalInterfaceDeclaration') ??
    kid(node, 'annotationInterfaceDeclaration');
  return decl ? nameOf(decl) : undefined;
}

/** The declaration of `pkg.Outer$Inner` (pass the part after the package: `Outer$Inner`). */
export function locateType(cst: CstNode, path: string): TypeLoc | undefined {
  const names = path.split('$');
  let candidates = typeDeclarationsIn(cst, 'unit');
  let found: TypeLoc | undefined;
  for (const name of names) {
    const node = candidates.find((n) => declName(n) === name);
    if (!node) return undefined;
    found = toLoc(node);
    if (!found) return undefined;
    candidates = typeDeclarationsIn(node, found.form);
  }
  return found;
}

// ---------- members ----------

export interface ModifierLoc {
  /** The keyword, or undefined for an annotation. */
  word: string | undefined;
  start: number;
  end: number;
}

/** Modifier keywords and annotations of a member declaration, and where its type/header starts. */
export function modifiersOf(node: CstNode): { mods: ModifierLoc[]; after: number } {
  const mods: ModifierLoc[] = [];
  let after = Infinity;
  for (const [name, list] of Object.entries(node.children)) {
    for (const e of list ?? []) {
      if ((e as IToken).image !== undefined) continue;
      const n = e as CstNode;
      if (name.endsWith('Modifier')) {
        const isAnnotation = kid(n, 'annotation') !== undefined;
        mods.push({
          word: isAnnotation ? undefined : images(n).join(''),
          start: startOf(n),
          end: endOf(n),
        });
      } else {
        after = Math.min(after, startOf(n));
      }
    }
  }
  mods.sort((a, b) => a.start - b.start);
  return { mods, after: Number.isFinite(after) ? after : startOf(node) };
}

/** The declarators of a field (`int a, b;` has two): name token and node. */
export function declaratorsOf(field: CstNode): { name: IToken; node: CstNode }[] {
  return kids(kid(field, 'variableDeclaratorList'), 'variableDeclarator').map((d) => ({
    name: toks(kid(d, 'variableDeclaratorId'), 'Identifier')[0]!,
    node: d,
  }));
}

/** The name token of a method declaration (class or interface). */
export function methodNameOf(method: CstNode): IToken | undefined {
  return toks(kid(kid(method, 'methodHeader'), 'methodDeclarator'), 'Identifier')[0];
}

/** Body of a member that has one (method body block, constructor body); undefined when `;`. */
export function hasBody(method: CstNode): boolean {
  const mb = kid(method, 'methodBody');
  return mb ? kid(mb, 'block') !== undefined : true;
}
