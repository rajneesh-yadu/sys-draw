/**
 * Pattern detection (J14): recognises design-pattern roles structurally on the CodeModel. It is a
 * heuristic: each match carries a score, a confidence label and the evidence it used, and the UI
 * says so. Detected: Strategy, State, Observer, Singleton, Decorator, Factory, Builder.
 */
import type { CodeModel, MethodModel, Range, TypeModel } from '@/core';

export const DETECTED_PATTERNS = [
  'strategy',
  'state',
  'observer',
  'singleton',
  'decorator',
  'factory',
  'builder',
] as const;
export type DetectedPattern = (typeof DETECTED_PATTERNS)[number];

/** Role names per pattern, in a fixed order (the overlay colours roles by this order). */
export const PATTERN_ROLES: Record<DetectedPattern, readonly string[]> = {
  strategy: ['Context', 'Strategy', 'ConcreteStrategy'],
  state: ['Context', 'State', 'ConcreteState'],
  observer: ['Subject', 'Observer', 'ConcreteObserver'],
  singleton: ['Singleton'],
  decorator: ['Component', 'Decorator', 'ConcreteDecorator', 'ConcreteComponent'],
  factory: ['Creator', 'ConcreteCreator', 'Product', 'ConcreteProduct'],
  builder: ['Builder', 'Product'],
};

export const PATTERN_NAMES: Record<DetectedPattern, string> = {
  strategy: 'Strategy',
  state: 'State',
  observer: 'Observer',
  singleton: 'Singleton',
  decorator: 'Decorator',
  factory: 'Factory',
  builder: 'Builder',
};

export type Confidence = 'high' | 'medium' | 'low';

export interface PatternRole {
  fqn: string;
  role: string;
}

export interface PatternMatch {
  /** Stable while the code keeps the same shape: `<pattern>:<anchor fqn>`. */
  key: string;
  pattern: DetectedPattern;
  name: string;
  /** Registry id of the pattern entry (may not exist yet). */
  patternId: `pattern.${string}`;
  /** 0..1 */
  score: number;
  confidence: Confidence;
  /** One entry per type and role; a type has at most one role per match. */
  roles: PatternRole[];
  /** Why it matched, in plain words. */
  evidence: string[];
  /** Where to jump: the anchor type's header. */
  file: string;
  range: Range;
}

/** Matches below this score are not reported. */
export const MIN_SCORE = 0.35;

export const confidenceOf = (score: number): Confidence =>
  score >= 0.8 ? 'high' : score >= 0.55 ? 'medium' : 'low';

const simple = (name: string) =>
  name.replace(/<.*$/s, '').replace(/\[\]/g, '').split(/[.$]/).pop() ?? name;
const isCtor = (t: TypeModel, m: MethodModel) => m.returns === '' && m.name === t.name;
const isClassLike = (t: TypeModel) =>
  t.kind === 'class' || t.kind === 'abstract' || t.kind === 'sealed';
const isAbstraction = (t: TypeModel) =>
  t.kind === 'interface' || t.kind === 'abstract' || t.kind === 'sealed';
const header = (r: Range): Range => ({
  startLine: r.startLine,
  startColumn: r.startColumn,
  endLine: r.startLine,
  endColumn: r.startColumn,
});
const ownerOf = (call: string) => call.slice(0, Math.max(0, call.lastIndexOf('.')));
const nameOf = (call: string) => call.slice(call.lastIndexOf('.') + 1);
/** `List<Listener>` / `Set<? extends Listener>` / `Listener[]` → 'Listener'. */
const elementName = (type: string) => {
  const arr = /^([\w.$]+)\[\]$/.exec(type);
  if (arr) return simple(arr[1]!);
  const m =
    /^(?:java\.util\.)?(?:List|ArrayList|LinkedList|Set|HashSet|LinkedHashSet|Collection|CopyOnWriteArrayList|Queue|Deque)<(?:\? extends )?([\w.$]+)>$/.exec(
      type,
    );
  return m ? simple(m[1]!) : undefined;
};

class Model {
  readonly idx: Map<string, TypeModel>;
  constructor(readonly m: CodeModel) {
    this.idx = new Map(m.types.map((t) => [t.fqn, t]));
  }
  /** Concrete board subtypes of `fqn`, transitively. */
  concreteSubtypes(fqn: string): TypeModel[] {
    const out: TypeModel[] = [];
    const seen = new Set<string>([fqn]);
    const queue = [fqn];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const t of this.m.types) {
        if (seen.has(t.fqn) || !(t.extends === cur || t.implements.includes(cur))) continue;
        seen.add(t.fqn);
        queue.push(t.fqn);
        if (t.kind === 'class' || t.kind === 'record' || t.kind === 'enum') out.push(t);
      }
    }
    return out;
  }
  isSubtype(t: TypeModel, of: string): boolean {
    const seen = new Set<string>();
    const walk = (x: TypeModel | undefined): boolean => {
      if (!x || seen.has(x.fqn)) return false;
      seen.add(x.fqn);
      if (x.extends === of || x.implements.includes(of)) return true;
      return [x.extends, ...x.implements].some((s) => walk(s ? this.idx.get(s) : undefined));
    };
    return walk(t);
  }
  /** The board type a type text names (simple-name match). */
  named(type: string): TypeModel | undefined {
    if (type.includes('<') || type.endsWith('[]')) return undefined;
    return (
      this.idx.get(type) ??
      this.m.types.find((t) => t.name === simple(type) && !t.fqn.includes('$'))
    );
  }
  relationKind(from: string, to: string, label?: string) {
    return this.m.relations.find(
      (r) => r.from === from && r.to === to && (label === undefined || r.label === label),
    )?.kind;
  }
}

function match(
  pattern: DetectedPattern,
  anchor: TypeModel,
  score: number,
  roles: PatternRole[],
  evidence: string[],
): PatternMatch {
  const s = Math.min(1, Math.round(score * 100) / 100);
  const seen = new Set<string>();
  return {
    key: `${pattern}:${anchor.fqn}`,
    pattern,
    name: PATTERN_NAMES[pattern],
    patternId: `pattern.${pattern === 'factory' ? 'factory-method' : pattern}`,
    score: s,
    confidence: confidenceOf(s),
    roles: roles.filter((r) => (seen.has(r.fqn) ? false : (seen.add(r.fqn), true))),
    evidence,
    file: anchor.file,
    range: header(anchor.range),
  };
}

/** Strategy and State: a context holding one abstraction with several implementations. */
function strategyOrState(M: Model): PatternMatch[] {
  const out: PatternMatch[] = [];
  for (const a of M.m.types) {
    if (!isAbstraction(a)) continue;
    const impls = M.concreteSubtypes(a.fqn);
    if (impls.length < 2) continue;
    const implSet = new Set(impls.map((i) => i.fqn));
    for (const c of M.m.types) {
      if (c.fqn === a.fqn || implSet.has(c.fqn) || M.isSubtype(c, a.fqn) || !isClassLike(c))
        continue;
      const field = c.fields.find((f) => !f.static && M.named(f.type)?.fqn === a.fqn);
      if (!field) continue;
      const delegates = c.methods.some((m) => m.calls.some((x) => ownerOf(x) === a.fqn));
      const injected = M.relationKind(c.fqn, a.fqn, field.name) === 'aggregation';
      // State: implementations switch the context to another state
      const transitions = impls.some((i) =>
        i.methods.some(
          (m) =>
            m.instantiates.some((x) => implSet.has(x) && x !== i.fqn) ||
            m.calls.some(
              (x) =>
                ownerOf(x) === c.fqn &&
                /^(set|change|transition)\w*State$|^setState$/.test(nameOf(x)),
            ),
        ),
      );
      const stateSetter = c.methods.some(
        (m) => /state/i.test(m.name) && m.params.some((p) => M.named(p.type)?.fqn === a.fqn),
      );
      const names = impls.map((i) => i.name).join(', ');
      if (transitions || (stateSetter && /State$/.test(a.name))) {
        const evidence = [
          `${c.name} holds a ${a.name} (${field.name}) with ${impls.length} implementations: ${names}`,
        ];
        let score = 0.5;
        if (delegates) {
          score += 0.2;
          evidence.push(`${c.name} delegates to it`);
        }
        if (transitions) {
          score += 0.2;
          evidence.push('the states switch the context to the next state');
        }
        if (stateSetter) {
          score += 0.1;
          evidence.push(`${c.name} lets the state be replaced`);
        }
        out.push(
          match(
            'state',
            c,
            score,
            [
              { fqn: c.fqn, role: 'Context' },
              { fqn: a.fqn, role: 'State' },
              ...impls.map((i) => ({ fqn: i.fqn, role: 'ConcreteState' })),
            ],
            evidence,
          ),
        );
        continue;
      }
      let score = 0.4;
      const evidence = [
        `${c.name} holds a ${a.name} (${field.name}); ${impls.length} implementations: ${names}`,
      ];
      if (delegates) {
        score += 0.3;
        evidence.push(`${c.name} calls it instead of checking which one it has`);
      }
      if (injected) {
        score += 0.2;
        evidence.push(`it is passed in (constructor or setter), so it can be swapped`);
      }
      if (a.kind === 'interface') score += 0.1;
      out.push(
        match(
          'strategy',
          c,
          score,
          [
            { fqn: c.fqn, role: 'Context' },
            { fqn: a.fqn, role: 'Strategy' },
            ...impls.map((i) => ({ fqn: i.fqn, role: 'ConcreteStrategy' })),
          ],
          evidence,
        ),
      );
    }
  }
  return out;
}

function observer(M: Model): PatternMatch[] {
  const out: PatternMatch[] = [];
  for (const s of M.m.types) {
    if (!isClassLike(s)) continue;
    for (const f of s.fields) {
      const el = elementName(f.type);
      const l = el ? M.m.types.find((t) => t.name === el) : undefined;
      if (!l || l.fqn === s.fqn) continue;
      const subscribe = s.methods.find(
        (m) =>
          m.body?.writes.includes(f.name) && m.params.some((p) => M.named(p.type)?.fqn === l.fqn),
      );
      const notify = s.methods.find((m) => m.calls.some((x) => ownerOf(x) === l.fqn));
      if (!subscribe && !notify) continue;
      const hint =
        /(listener|observer|subscriber|handler|watcher)s?$/i.test(f.name) ||
        /(Listener|Observer|Subscriber|Handler)$/.test(l.name);
      if (!isAbstraction(l) && !hint) continue;
      const impls = M.concreteSubtypes(l.fqn);
      let score = 0.3;
      const evidence = [`${s.name} keeps a list of ${l.name} (${f.name})`];
      if (subscribe) {
        score += 0.25;
        evidence.push(`${subscribe.name}() registers one`);
      }
      if (notify) {
        score += 0.25;
        evidence.push(`${notify.name}() calls each of them`);
      }
      if (isAbstraction(l)) score += 0.1;
      if (hint) score += 0.1;
      out.push(
        match(
          'observer',
          s,
          score,
          [
            { fqn: s.fqn, role: 'Subject' },
            { fqn: l.fqn, role: 'Observer' },
            ...impls.map((i) => ({ fqn: i.fqn, role: 'ConcreteObserver' })),
          ],
          evidence,
        ),
      );
    }
  }
  return out;
}

function singleton(M: Model): PatternMatch[] {
  const out: PatternMatch[] = [];
  for (const t of M.m.types) {
    if (t.kind === 'enum') {
      const constants = t.fields.filter((f) => f.static && f.final && f.type === t.name);
      if (constants.length === 1 && constants[0]!.name === 'INSTANCE') {
        out.push(
          match(
            'singleton',
            t,
            0.9,
            [{ fqn: t.fqn, role: 'Singleton' }],
            ['an enum with a single INSTANCE constant (the JVM guarantees one instance)'],
          ),
        );
      }
      continue;
    }
    if (!isClassLike(t)) continue;
    const ctors = t.methods.filter((m) => isCtor(t, m));
    if (ctors.length === 0 || ctors.some((c) => c.visibility !== 'private')) continue;
    const holders = M.m.types.filter((x) => x.fqn === t.fqn || x.fqn.startsWith(`${t.fqn}$`));
    const self = holders.flatMap((h) =>
      h.fields.filter((f) => f.static && simple(f.type) === t.name),
    );
    if (self.length === 0) continue;
    const accessor = t.methods.find(
      (m) => m.static && m.params.length === 0 && simple(m.returns) === t.name,
    );
    const evidence = ['private constructor', `a static ${t.name} field (${self[0]!.name})`];
    let score = 0.55;
    if (accessor) {
      score += 0.35;
      evidence.push(`${accessor.name}() hands out the one instance`);
    } else if (self.some((f) => f.visibility === 'public' && f.final)) {
      score += 0.15;
      evidence.push('a public static final instance');
    }
    out.push(match('singleton', t, score, [{ fqn: t.fqn, role: 'Singleton' }], evidence));
  }
  return out;
}

function decorator(M: Model): PatternMatch[] {
  const out: PatternMatch[] = [];
  for (const d of M.m.types) {
    if (!isClassLike(d)) continue;
    for (const sup of [d.extends, ...d.implements]) {
      const a = sup ? M.idx.get(sup) : undefined;
      if (!a || !isAbstraction(a)) continue;
      const field = d.fields.find((f) => !f.static && M.named(f.type)?.fqn === a.fqn);
      if (!field) continue;
      const kind = M.relationKind(d.fqn, a.fqn, field.name);
      const delegates = d.methods.filter((m) =>
        m.calls.some((x) => ownerOf(x) === a.fqn && nameOf(x) === m.name),
      );
      const wrappers = M.concreteSubtypes(d.fqn);
      const others = M.concreteSubtypes(a.fqn).filter(
        (x) => x.fqn !== d.fqn && !M.isSubtype(x, d.fqn),
      );
      let score = 0.35;
      const evidence = [`${d.name} is a ${a.name} and also holds one (${field.name})`];
      if (kind === 'aggregation') {
        score += 0.25;
        evidence.push('the wrapped object is passed in');
      } else if (kind === 'composition') {
        evidence.push(`it creates the wrapped object itself (closer to a Proxy)`);
      }
      if (delegates.length > 0) {
        score += 0.3;
        evidence.push(
          `${delegates.map((m) => `${m.name}()`).join(', ')} forward to it and add behaviour`,
        );
      }
      if (wrappers.length > 0) score += 0.1;
      out.push(
        match(
          'decorator',
          d,
          score,
          [
            { fqn: a.fqn, role: 'Component' },
            { fqn: d.fqn, role: 'Decorator' },
            ...wrappers.map((w) => ({ fqn: w.fqn, role: 'ConcreteDecorator' })),
            ...others.map((o) => ({ fqn: o.fqn, role: 'ConcreteComponent' })),
          ],
          evidence,
        ),
      );
      break;
    }
  }
  return out;
}

function factory(M: Model): PatternMatch[] {
  const out: PatternMatch[] = [];
  const done = new Set<string>();
  for (const f of M.m.types) {
    for (const m of f.methods) {
      const r = m.returns ? M.named(m.returns) : undefined;
      if (!r || !isAbstraction(r) || r.fqn === f.fqn) continue;
      const key = `${f.fqn}|${r.fqn}`;
      if (done.has(key)) continue;
      // Factory Method: an abstract creator method overridden by subclasses that create products
      if (m.abstract && isClassLike(f)) {
        const creators = M.concreteSubtypes(f.fqn).filter((s) =>
          s.methods.some(
            (x) =>
              x.name === m.name &&
              x.instantiates.some((n) => M.idx.get(n) && M.isSubtype(M.idx.get(n)!, r.fqn)),
          ),
        );
        if (creators.length === 0) continue;
        done.add(key);
        const products = [
          ...new Set(
            creators.flatMap((s) =>
              s.methods.filter((x) => x.name === m.name).flatMap((x) => x.instantiates),
            ),
          ),
        ]
          .map((n) => M.idx.get(n))
          .filter((x): x is TypeModel => !!x);
        out.push(
          match(
            'factory',
            f,
            0.85,
            [
              { fqn: f.fqn, role: 'Creator' },
              ...creators.map((c) => ({ fqn: c.fqn, role: 'ConcreteCreator' })),
              { fqn: r.fqn, role: 'Product' },
              ...products.map((p) => ({ fqn: p.fqn, role: 'ConcreteProduct' })),
            ],
            [
              `${f.name}.${m.name}() is abstract and returns a ${r.name}`,
              `${creators.map((c) => c.name).join(', ')} decide which ${r.name} to create`,
            ],
          ),
        );
        continue;
      }
      if (!m.body) continue;
      const made = m.instantiates
        .map((n) => M.idx.get(n))
        .filter((x): x is TypeModel => !!x && M.isSubtype(x, r.fqn));
      const named = /Factory$/.test(f.name) || /^(create|make|new|of|from|for|build)/.test(m.name);
      if (made.length < 2 && !(made.length === 1 && named)) continue;
      done.add(key);
      let score = made.length >= 2 ? 0.7 : 0.5;
      const evidence = [
        `${f.name}.${m.name}() returns a ${r.name} and decides which one: ${made.map((x) => x.name).join(', ')}`,
      ];
      if (named) {
        score += 0.15;
        evidence.push('named like a factory');
      }
      if (m.static) score += 0.05;
      out.push(
        match(
          'factory',
          f,
          score,
          [
            { fqn: f.fqn, role: 'Creator' },
            { fqn: r.fqn, role: 'Product' },
            ...made.map((p) => ({ fqn: p.fqn, role: 'ConcreteProduct' })),
          ],
          evidence,
        ),
      );
    }
  }
  return out;
}

function builder(M: Model): PatternMatch[] {
  const out: PatternMatch[] = [];
  for (const b of M.m.types) {
    if (!isClassLike(b)) continue;
    const fluent = b.methods.filter(
      (m) =>
        !m.static &&
        !isCtor(b, m) &&
        simple(m.returns) === b.name &&
        (m.body?.writes.length ?? 0) > 0,
    );
    if (fluent.length < 2) continue;
    const build = b.methods.find((m) => {
      const p = m.returns ? M.named(m.returns) : undefined;
      return p && p.fqn !== b.fqn && m.instantiates.includes(p.fqn);
    });
    const product = build ? M.named(build.returns) : undefined;
    let score = 0.3 + Math.min(0.2, fluent.length * 0.05);
    const evidence = [
      `${fluent.length} chainable setters (${fluent
        .slice(0, 3)
        .map((m) => `${m.name}()`)
        .join(', ')}…) return the builder`,
    ];
    if (build && product) {
      score += 0.35;
      evidence.push(`${build.name}() creates the ${product.name}`);
      if (
        b.fqn.startsWith(`${product.fqn}$`) ||
        product.methods.some(
          (m) => isCtor(product, m) && m.params.some((p) => simple(p.type) === b.name),
        )
      ) {
        score += 0.1;
        evidence.push(`${product.name} is built from the builder`);
      }
    }
    out.push(
      match(
        'builder',
        b,
        score,
        [
          { fqn: b.fqn, role: 'Builder' },
          ...(product ? [{ fqn: product.fqn, role: 'Product' }] : []),
        ],
        evidence,
      ),
    );
  }
  return out;
}

/** Every pattern match at or above MIN_SCORE, best first. */
export function detectPatterns(model: CodeModel): PatternMatch[] {
  const M = new Model(model);
  const all = [
    ...strategyOrState(M),
    ...observer(M),
    ...singleton(M),
    ...decorator(M),
    ...factory(M),
    ...builder(M),
  ].filter((x) => x.score >= MIN_SCORE);
  const byKey = new Map<string, PatternMatch>();
  for (const x of all) {
    const old = byKey.get(x.key);
    if (!old || x.score > old.score) byKey.set(x.key, x);
  }
  return [...byKey.values()].sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
}
