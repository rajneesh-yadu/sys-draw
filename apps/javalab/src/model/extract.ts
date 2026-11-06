/**
 * Per-file pass: CST → declarations (types, fields, method signatures) plus the raw facts the
 * project pass (project.ts) needs to resolve names and derive relations. Pure; no cross-file lookups.
 */
import type { FieldModel, MethodModel, Range, TypeModel, Visibility } from '@/core';
import {
  findAll,
  images,
  isToken,
  kid,
  kids,
  ordered,
  rangeOf,
  toks,
  typeText,
  type CstNode,
} from './cst';

export interface ImportFact {
  /** `java.util.List`, or the package/type for wildcard imports (`java.util`). */
  name: string;
  static: boolean;
  wildcard: boolean;
}

/** A field as the relation pass sees it. */
export interface FieldFact {
  name: string;
  type: string;
  static: boolean;
  enumConstant: boolean;
  recordComponent: boolean;
  initializer?: CstNode;
}

/** A method, constructor or initializer body to analyse for calls, `new` and field usage. */
export interface BodyFact {
  /** Index into `TypeModel.methods`, or -1 for field/instance/static initializers. */
  method: number;
  params: { name: string; type: string }[];
  /** Whether the member is visible outside the type (exposing a field through it counts). */
  exported: boolean;
  /** Declared `synchronized` (J14). */
  synchronized?: boolean;
  body: CstNode | undefined;
}

export interface TypeFact {
  model: TypeModel;
  /** FQN of the enclosing type for nested types. */
  outer?: string;
  /** Supertypes as written. */
  extendsText?: string;
  /** Interfaces extend several interfaces; kept separately from `extendsText`. */
  extendsAll: string[];
  implementsText: string[];
  permitsText: string[];
  fields: FieldFact[];
  bodies: BodyFact[];
  /** Type parameters visible in this type (own + enclosing). */
  typeParams: string[];
}

export interface FileFacts {
  path: string;
  src: string;
  pkg: string;
  imports: ImportFact[];
  /** Every declared type, nested ones included (`pkg.Outer$Inner`). */
  types: TypeFact[];
  /** Names used in type positions, for "cannot find symbol" (first identifier only). */
  typeRefs: { name: string; range: Range; typeParams: ReadonlySet<string> }[];
  /** The public top-level type, to check against the file name. */
  publicTopLevel?: { name: string; range: Range };
}

const KEYWORD_MODIFIERS = new Set([
  'public',
  'protected',
  'private',
  'abstract',
  'static',
  'final',
  'sealed',
  'non-sealed',
  'strictfp',
  'default',
  'synchronized',
  'native',
  'transient',
  'volatile',
]);

/** Splits modifier nodes (classModifier, fieldModifier, …) into keywords and annotation names. */
function modifiersOf(nodes: CstNode[]): { modifiers: string[]; annotations: string[] } {
  const modifiers: string[] = [];
  const annotations: string[] = [];
  for (const n of nodes) {
    const ann = kid(n, 'annotation');
    if (ann) {
      const name = kid(ann, 'typeName');
      if (name) annotations.push(images(name).join(''));
      continue;
    }
    const word = images(n).join('');
    if (KEYWORD_MODIFIERS.has(word)) modifiers.push(word);
  }
  return { modifiers, annotations };
}

function visibilityOf(modifiers: string[], fallback: Visibility): Visibility {
  if (modifiers.includes('public')) return 'public';
  if (modifiers.includes('protected')) return 'protected';
  if (modifiers.includes('private')) return 'private';
  return fallback;
}

function typeParamNames(tp: CstNode | undefined): string[] {
  return findAll(tp, 'typeParameter').map((p) => images(kid(p, 'typeIdentifier')!)[0]!);
}

function typeParamTexts(src: string, tp: CstNode | undefined): string[] {
  return kids(kid(tp, 'typeParameterList'), 'typeParameter').map((p) => typeText(src, p));
}

function interfaceTypes(src: string, list: CstNode | undefined): string[] {
  return kids(list, 'interfaceType').map((t) => typeText(src, t));
}

function permitsOf(node: CstNode | undefined): string[] {
  if (!node) return [];
  return images(node)
    .filter((w) => w !== 'permits')
    .join('')
    .split(',')
    .filter(Boolean);
}

/** `int a[]` keeps the dims on the declarator id. */
function declaratorDims(id: CstNode | undefined): string {
  const dims = kid(id, 'dims');
  return dims ? images(dims).join('') : '';
}

interface Ctx {
  src: string;
  path: string;
  pkg: string;
  out: FileFacts;
}

function params(ctx: Ctx, list: CstNode | undefined): { name: string; type: string }[] {
  const out: { name: string; type: string }[] = [];
  for (const p of kids(list, 'formalParameter')) {
    const regular = kid(p, 'variableParaRegularParameter');
    if (regular) {
      const id = kid(regular, 'variableDeclaratorId')!;
      out.push({
        name: toks(id, 'Identifier')[0]?.image ?? '_',
        type: typeText(ctx.src, kid(regular, 'unannType')!) + declaratorDims(id),
      });
      continue;
    }
    const varargs = kid(p, 'variableArityParameter');
    if (varargs) {
      out.push({
        name: toks(varargs, 'Identifier')[0]?.image ?? '_',
        type: `${typeText(ctx.src, kid(varargs, 'unannType')!)}...`,
      });
    }
  }
  return out;
}

function newType(
  ctx: Ctx,
  node: CstNode,
  kind: TypeModel['kind'],
  name: string,
  mods: { modifiers: string[]; annotations: string[] },
  tp: CstNode | undefined,
  outer: TypeFact | undefined,
): TypeFact {
  const fqn = outer ? `${outer.model.fqn}$${name}` : ctx.pkg ? `${ctx.pkg}.${name}` : name;
  return {
    model: {
      fqn,
      name,
      pkg: ctx.pkg,
      file: ctx.path,
      range: rangeOf(node),
      kind,
      modifiers: mods.modifiers,
      typeParams: typeParamTexts(ctx.src, tp),
      annotations: mods.annotations,
      implements: [],
      fields: [],
      methods: [],
    },
    ...(outer ? { outer: outer.model.fqn } : {}),
    extendsAll: [],
    implementsText: [],
    permitsText: [],
    fields: [],
    bodies: [],
    typeParams: [...(outer?.typeParams ?? []), ...typeParamNames(tp)],
  };
}

function addField(
  t: TypeFact,
  f: FieldModel,
  fact: Omit<FieldFact, 'name' | 'type' | 'static'>,
): void {
  t.model.fields.push(f);
  t.fields.push({ name: f.name, type: f.type, static: f.static, ...fact });
}

function fieldDeclaration(ctx: Ctx, t: TypeFact, node: CstNode, inInterface: boolean): void {
  const mods = modifiersOf([...kids(node, 'fieldModifier'), ...kids(node, 'constantModifier')]);
  const type = typeText(ctx.src, kid(node, 'unannType')!);
  const isStatic = inInterface || mods.modifiers.includes('static');
  const isFinal = inInterface || mods.modifiers.includes('final');
  for (const d of kids(kid(node, 'variableDeclaratorList'), 'variableDeclarator')) {
    const id = kid(d, 'variableDeclaratorId')!;
    const init = kid(d, 'variableInitializer');
    addField(
      t,
      {
        name: toks(id, 'Identifier')[0]!.image,
        type: type + declaratorDims(id),
        visibility: visibilityOf(mods.modifiers, inInterface ? 'public' : 'package'),
        static: isStatic,
        final: isFinal,
        ...(mods.modifiers.includes('volatile') ? { volatile: true } : {}),
        range: rangeOf(node),
      },
      { enumConstant: false, recordComponent: false, ...(init ? { initializer: init } : {}) },
    );
  }
}

function methodDeclaration(ctx: Ctx, t: TypeFact, node: CstNode, inInterface: boolean): void {
  const mods = modifiersOf([
    ...kids(node, 'methodModifier'),
    ...kids(node, 'interfaceMethodModifier'),
  ]);
  const header = kid(node, 'methodHeader')!;
  const decl = kid(header, 'methodDeclarator')!;
  const result = kid(header, 'result')!;
  const resultType = kid(result, 'unannType');
  const body = kid(kid(node, 'methodBody'), 'block');
  const isStatic = mods.modifiers.includes('static');
  const isAbstract = inInterface
    ? !body &&
      !isStatic &&
      !mods.modifiers.includes('default') &&
      !mods.modifiers.includes('private')
    : mods.modifiers.includes('abstract');
  const visibility = visibilityOf(mods.modifiers, inInterface ? 'public' : 'package');
  const ps = params(ctx, kid(decl, 'formalParameterList'));
  const m: MethodModel = {
    name: toks(decl, 'Identifier')[0]!.image,
    params: ps,
    returns: (resultType ? typeText(ctx.src, resultType) : 'void') + declaratorDims(decl),
    visibility,
    static: isStatic,
    abstract: isAbstract,
    override: mods.annotations.includes('Override'),
    calls: [],
    instantiates: [],
    range: rangeOf(node),
  };
  t.bodies.push({
    method: t.model.methods.length,
    params: ps,
    exported: visibility !== 'private',
    synchronized: mods.modifiers.includes('synchronized'),
    body,
  });
  t.model.methods.push(m);
}

function constructor(t: TypeFact, node: CstNode, ps: { name: string; type: string }[]): void {
  const mods = modifiersOf(kids(node, 'constructorModifier'));
  const visibility = visibilityOf(mods.modifiers, t.model.kind === 'enum' ? 'private' : 'package');
  t.bodies.push({
    method: t.model.methods.length,
    params: ps,
    exported: visibility !== 'private',
    body: kid(node, 'constructorBody'),
  });
  t.model.methods.push({
    name: t.model.name,
    params: ps,
    returns: '',
    visibility,
    static: false,
    abstract: false,
    override: false,
    calls: [],
    instantiates: [],
    range: rangeOf(node),
  });
}

function classBodyDeclarations(ctx: Ctx, t: TypeFact, decls: CstNode[]): void {
  for (const cbd of decls) {
    const member = kid(cbd, 'classMemberDeclaration');
    if (member) {
      const field = kid(member, 'fieldDeclaration');
      if (field) fieldDeclaration(ctx, t, field, false);
      const method = kid(member, 'methodDeclaration');
      if (method) methodDeclaration(ctx, t, method, false);
      nestedTypes(ctx, t, member);
      continue;
    }
    const ctor = kid(cbd, 'constructorDeclaration');
    if (ctor) {
      constructor(
        t,
        ctor,
        params(ctx, kid(kid(ctor, 'constructorDeclarator'), 'formalParameterList')),
      );
      continue;
    }
    const init = kid(cbd, 'instanceInitializer') ?? kid(cbd, 'staticInitializer');
    if (init) t.bodies.push({ method: -1, params: [], exported: false, body: init });
  }
}

function nestedTypes(ctx: Ctx, t: TypeFact, member: CstNode): void {
  const c = kid(member, 'classDeclaration');
  if (c) classDeclaration(ctx, c, t);
  const i = kid(member, 'interfaceDeclaration');
  if (i) interfaceDeclaration(ctx, i, t);
}

function classDeclaration(ctx: Ctx, node: CstNode, outer?: TypeFact): void {
  const mods = modifiersOf(kids(node, 'classModifier'));
  const normal = kid(node, 'normalClassDeclaration');
  const en = kid(node, 'enumDeclaration');
  const rec = kid(node, 'recordDeclaration');
  const decl = normal ?? en ?? rec;
  if (!decl) return;
  const name = images(kid(decl, 'typeIdentifier')!)[0]!;
  const kind: TypeModel['kind'] = en
    ? 'enum'
    : rec
      ? 'record'
      : mods.modifiers.includes('sealed')
        ? 'sealed'
        : mods.modifiers.includes('abstract')
          ? 'abstract'
          : 'class';
  const tp = kid(decl, 'typeParameters');
  const t = newType(ctx, node, kind, name, mods, tp, outer);
  ctx.out.types.push(t);
  if (!outer && mods.modifiers.includes('public')) {
    ctx.out.publicTopLevel = { name, range: rangeOf(kid(decl, 'typeIdentifier')!) };
  }
  t.implementsText = interfaceTypes(
    ctx.src,
    kid(kid(decl, 'classImplements'), 'interfaceTypeList'),
  );
  if (normal) {
    const ext = kid(kid(normal, 'classExtends'), 'classType');
    if (ext) t.extendsText = typeText(ctx.src, ext);
    t.permitsText = permitsOf(kid(normal, 'classPermits'));
    classBodyDeclarations(ctx, t, kids(kid(normal, 'classBody'), 'classBodyDeclaration'));
  } else if (en) {
    const body = kid(en, 'enumBody');
    for (const c of kids(kid(body, 'enumConstantList'), 'enumConstant')) {
      const id = toks(c, 'Identifier')[0]!;
      addField(
        t,
        {
          name: id.image,
          type: name,
          visibility: 'public',
          static: true,
          final: true,
          range: rangeOf(c),
        },
        { enumConstant: true, recordComponent: false },
      );
      // Arguments and constant bodies are analysed with the initializers.
      t.bodies.push({ method: -1, params: [], exported: false, body: c });
    }
    classBodyDeclarations(ctx, t, kids(kid(body, 'enumBodyDeclarations'), 'classBodyDeclaration'));
  } else if (rec) {
    const comps: { name: string; type: string }[] = [];
    for (const c of kids(kid(kid(rec, 'recordHeader'), 'recordComponentList'), 'recordComponent')) {
      const type = kid(c, 'unannType');
      const varargs = kid(c, 'variableArityRecordComponent');
      const nameTok = toks(c, 'Identifier')[0] ?? toks(varargs, 'Identifier')[0];
      if (!type || !nameTok) continue;
      const comp = { name: nameTok.image, type: typeText(ctx.src, type) + (varargs ? '...' : '') };
      comps.push(comp);
      addField(
        t,
        { ...comp, visibility: 'private', static: false, final: true, range: rangeOf(c) },
        { enumConstant: false, recordComponent: true },
      );
    }
    for (const rbd of kids(kid(rec, 'recordBody'), 'recordBodyDeclaration')) {
      const compact = kid(rbd, 'compactConstructorDeclaration');
      if (compact) constructor(t, compact, comps);
      const cbd = kid(rbd, 'classBodyDeclaration');
      if (cbd) classBodyDeclarations(ctx, t, [cbd]);
    }
  }
}

function interfaceDeclaration(ctx: Ctx, node: CstNode, outer?: TypeFact): void {
  const mods = modifiersOf(kids(node, 'interfaceModifier'));
  const normal = kid(node, 'normalInterfaceDeclaration');
  const annotation = kid(node, 'annotationInterfaceDeclaration');
  const decl = normal ?? annotation;
  if (!decl) return;
  const name = images(kid(decl, 'typeIdentifier')!)[0]!;
  const tp = kid(decl, 'typeParameters');
  const t = newType(ctx, node, 'interface', name, mods, tp, outer);
  if (annotation) t.model.annotations.push('interface');
  ctx.out.types.push(t);
  if (!outer && mods.modifiers.includes('public')) {
    ctx.out.publicTopLevel = { name, range: rangeOf(kid(decl, 'typeIdentifier')!) };
  }
  if (!normal) return;
  t.extendsAll = interfaceTypes(ctx.src, kid(kid(normal, 'interfaceExtends'), 'interfaceTypeList'));
  t.permitsText = permitsOf(kid(normal, 'interfacePermits'));
  for (const m of kids(kid(normal, 'interfaceBody'), 'interfaceMemberDeclaration')) {
    const constant = kid(m, 'constantDeclaration');
    if (constant) fieldDeclaration(ctx, t, constant, true);
    const method = kid(m, 'interfaceMethodDeclaration');
    if (method) methodDeclaration(ctx, t, method, true);
    nestedTypes(ctx, t, m);
  }
}

/** Nodes that name a type, for unknown-type checks. */
const TYPE_NAME_NODES = new Set([
  'unannClassType',
  'classType',
  'classOrInterfaceTypeToInstantiate',
]);

function collectTypeRefs(ctx: Ctx, root: CstNode): void {
  // Type parameters are scoped to their declaration; collecting them per file is close enough.
  const typeParams = new Set(
    findAll(root, 'typeParameter').map((p) => images(kid(p, 'typeIdentifier')!)[0]!),
  );
  const walk = (n: CstNode) => {
    for (const e of ordered(n)) {
      if (isToken(e)) continue;
      if (e.name === 'annotation') continue;
      if (TYPE_NAME_NODES.has(e.name)) {
        const first = toks(e, 'Identifier')[0];
        if (first && /^[A-Z]/.test(first.image) && first.image !== 'var') {
          ctx.out.typeRefs.push({
            name: first.image,
            range: {
              startLine: first.startLine ?? 1,
              startColumn: first.startColumn ?? 1,
              endLine: first.endLine ?? first.startLine ?? 1,
              endColumn: first.endColumn ?? first.startColumn ?? 1,
            },
            typeParams,
          });
        }
      }
      walk(e);
    }
  };
  walk(root);
}

/** Extracts declarations from a parsed compilation unit. */
export function extractFile(path: string, src: string, cst: CstNode): FileFacts {
  const unit = kid(cst, 'ordinaryCompilationUnit');
  const pkgDecl = kid(unit, 'packageDeclaration');
  const pkg = pkgDecl
    ? toks(pkgDecl, 'Identifier')
        .map((t) => t.image)
        .join('.')
    : '';
  const out: FileFacts = { path, src, pkg, imports: [], types: [], typeRefs: [] };
  for (const imp of kids(unit, 'importDeclaration')) {
    const words = images(imp);
    const isStatic = words[1] === 'static';
    const wildcard = words.includes('*');
    const name = words
      .filter((w) => w !== 'import' && w !== 'static' && w !== ';' && w !== '*')
      .join('')
      .replace(/\.$/, '');
    if (name) out.imports.push({ name, static: isStatic, wildcard });
  }
  const ctx: Ctx = { src, path, pkg, out };
  for (const td of kids(unit, 'typeDeclaration')) {
    const c = kid(td, 'classDeclaration');
    if (c) classDeclaration(ctx, c);
    const i = kid(td, 'interfaceDeclaration');
    if (i) interfaceDeclaration(ctx, i);
  }
  if (unit) collectTypeRefs(ctx, unit);
  return out;
}
