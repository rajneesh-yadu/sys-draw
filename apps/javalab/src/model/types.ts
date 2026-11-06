/** A tiny parser for normalised Java type text (`Map<String, List<Spot>>[]`), used for relations. */

export interface TypeRef {
  /** As written, possibly qualified: `List`, `java.util.List`, `Outer.Inner`. */
  name: string;
  args: TypeRef[];
  /** Array dimensions (varargs count as one). */
  dims: number;
  /** `?`, `? extends X` and `? super X` keep X (or Object for a bare `?`). */
  wildcard?: boolean;
}

const PRIMITIVES = new Set([
  'byte',
  'short',
  'int',
  'long',
  'float',
  'double',
  'char',
  'boolean',
  'void',
]);

export function isPrimitive(name: string): boolean {
  return PRIMITIVES.has(name);
}

export function parseTypeRef(text: string): TypeRef | undefined {
  let i = 0;
  const s = text.trim();
  const ws = () => {
    while (s[i] === ' ') i++;
  };
  const one = (): TypeRef | undefined => {
    ws();
    // annotations inside types: @NonNull String
    while (s[i] === '@') {
      i++;
      while (i < s.length && /[\w$.]/.test(s[i]!)) i++;
      ws();
    }
    let wildcard = false;
    if (s[i] === '?') {
      wildcard = true;
      i++;
      ws();
      const m = /^(extends|super)\s+/.exec(s.slice(i));
      if (!m) return { name: 'Object', args: [], dims: 0, wildcard };
      i += m[0].length;
    }
    const start = i;
    while (i < s.length && /[\w$.]/.test(s[i]!)) {
      if (s[i] === '.' && s.slice(i, i + 3) === '...') break;
      i++;
    }
    const name = s.slice(start, i);
    if (!name) return undefined;
    const args: TypeRef[] = [];
    ws();
    if (s[i] === '<') {
      i++;
      for (;;) {
        ws();
        if (s[i] === '>') {
          i++;
          break;
        }
        const a = one();
        if (a) args.push(a);
        ws();
        // intersection bounds: T extends A & B
        while (s[i] === '&') {
          i++;
          one();
          ws();
        }
        if (s[i] === ',') i++;
        else if (s[i] === '>') {
          i++;
          break;
        } else if (i >= s.length) break;
        else i++;
      }
      // Outer<A>.Inner: keep the inner name
      if (s[i] === '.' && s.slice(i, i + 3) !== '...') {
        i++;
        const rest = one();
        if (rest) return { ...rest, name: `${name}.${rest.name}`, wildcard };
      }
    }
    let dims = 0;
    for (;;) {
      ws();
      if (s.slice(i, i + 2) === '[]') {
        dims++;
        i += 2;
      } else if (s.slice(i, i + 3) === '...') {
        dims++;
        i += 3;
      } else break;
    }
    return wildcard ? { name, args, dims, wildcard } : { name, args, dims };
  };
  return one();
}

/** `java.util.List` → `List`; `Outer.Inner` → `Inner`. */
export function simpleName(name: string): string {
  return name.slice(name.lastIndexOf('.') + 1);
}

/** Collection-like JDK types whose first type argument is the element. */
export const COLLECTIONS = new Set(
  (
    'Collection List ArrayList LinkedList Set HashSet LinkedHashSet TreeSet SortedSet NavigableSet ' +
    'SequencedCollection SequencedSet Queue Deque ArrayDeque PriorityQueue Stack Vector Iterable ' +
    'CopyOnWriteArrayList CopyOnWriteArraySet BlockingQueue LinkedBlockingQueue ArrayBlockingQueue ' +
    'PriorityBlockingQueue ConcurrentLinkedQueue ConcurrentLinkedDeque LinkedBlockingDeque ' +
    'BlockingDeque DelayQueue ConcurrentSkipListSet EnumSet Iterator Stream'
  ).split(' '),
);
/** Map-like JDK types whose second type argument is the element (the value). */
export const MAPS = new Set(
  (
    'Map HashMap LinkedHashMap TreeMap SortedMap NavigableMap SequencedMap ConcurrentHashMap ' +
    'ConcurrentMap ConcurrentSkipListMap EnumMap WeakHashMap IdentityHashMap Hashtable'
  ).split(' '),
);
export const OPTIONALS = new Set(['Optional']);

/** Element type of a collection/map/optional/array, or undefined if `t` is not one. */
export function elementOf(t: TypeRef): { element: TypeRef; many: boolean } | undefined {
  if (t.dims > 0) return { element: { ...t, dims: t.dims - 1 }, many: true };
  const n = simpleName(t.name);
  if (COLLECTIONS.has(n) && t.args[0]) return { element: t.args[0], many: true };
  if (MAPS.has(n) && t.args[1]) return { element: t.args[1], many: true };
  if (OPTIONALS.has(n) && t.args[0]) return { element: t.args[0], many: false };
  return undefined;
}

/** Methods of collections/optionals that return one element. */
export const ELEMENT_METHODS = new Set(
  (
    'get getFirst getLast remove removeFirst removeLast poll pollFirst pollLast peek peekFirst ' +
    'peekLast pop element first last floor ceiling higher lower next take orElse orElseThrow ' +
    'orElseGet getOrDefault computeIfAbsent putIfAbsent'
  ).split(' '),
);

/** Methods that add an element to a collection/map (their arguments become elements). */
export const ADD_METHODS = new Set(
  'add addAll addFirst addLast offer offerFirst offerLast push put putIfAbsent putAll set'.split(
    ' ',
  ),
);
