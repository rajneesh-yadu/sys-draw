/**
 * Noun extraction for step 3 ("find the entities"): candidate class names from the requirement
 * sentences. A small heuristic, not NLP: drop stop words, verbs, adjectives and adverbs from fixed
 * lists, singularise, and join two adjacent candidates that read as one thing ("parking spot",
 * "display board"). Good enough to start the discussion; the user decides which become classes.
 */

export interface NounCandidate {
  /** Lower-case singular words, e.g. 'parking spot'. */
  noun: string;
  /** PascalCase class name, e.g. 'ParkingSpot'. */
  className: string;
  /** How often it appears in the requirements. */
  count: number;
}

export interface TextPart {
  text: string;
  /** Set when this part is a candidate noun. */
  noun?: string;
}

const STOP = new Set(
  (
    'a an the and or of to in on at by for from with without into onto than then that this these those ' +
    "it its it's they them their there here who whom whose which what when where why how is are was were " +
    'be been being has have had do does did not no nor only also too very more most less least each every ' +
    'any all some one two three four five ten same other another own such can could may might must shall ' +
    'should will would get gets got per via both either neither if else so as but out up down off over under ' +
    'e.g i.e etc time times way ways thing things kind kinds based use uses used using ' +
    'number numbers rule rules class classes type types flat weekend'
  ).split(/\s+/),
);

/** Verbs, adjectives and adverbs common in requirement sentences. */
const NOT_NOUN = new Set(
  (
    'park parks parked unpark unparks pay pays paid hand hands handed free freed fits fit fitting ' +
    'show shows shown work works working add adds added edit edits editing differ differs change changes ' +
    'calculate calculated count counts counted make makes made keep keeps need needs give gives given ' +
    'support supports supported allow allows allowed exist exists enough real different new existing ' +
    'several same multiple many few big bigger small smaller large larger first last next never always ' +
    'advance processing'
  ).split(/\s+/),
);

/** Words that are nouns even though they end like verbs/adjectives. */
const KEEP = new Set(['parking', 'pricing', 'billing', 'booking', 'listing']);

export function singular(word: string): string {
  const w = word.toLowerCase();
  if (w.length <= 3 || w.endsWith('ss') || w.endsWith('us') || w.endsWith('is')) return w;
  if (w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (/(ches|shes|xes|sses|zzes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s')) return w.slice(0, -1);
  return w;
}

const isCandidate = (word: string) => {
  const w = word.toLowerCase();
  if (KEEP.has(w)) return true;
  const one = singular(w);
  if (w.length < 3 || STOP.has(w) || STOP.has(one) || NOT_NOUN.has(w) || NOT_NOUN.has(one))
    return false;
  if (/(ly|ed|ing|ous|ful|able|ible|ive)$/.test(w)) return false;
  return /^[a-z]+$/.test(w);
};

const pascal = (noun: string) =>
  noun
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

/** Compounds: the first word only qualifies the second (a parking spot, an exit gate). */
const MODIFIERS = new Set(['parking', 'display', 'entry', 'exit', 'spot', 'vehicle', 'payment']);

interface Token {
  text: string;
  start: number;
  /** Candidate noun (singular), or the compound it starts. */
  noun?: string;
  /** Second word of a compound: covered by the previous token. */
  joined?: boolean;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const m of text.matchAll(/[A-Za-z][A-Za-z'-]*/g)) {
    const raw = m[0].replace(/'s$/, '');
    tokens.push({
      text: raw,
      start: m.index,
      ...(isCandidate(raw) ? { noun: singular(raw) } : {}),
    });
  }
  for (let i = 0; i + 1 < tokens.length; i++) {
    const a = tokens[i]!;
    const b = tokens[i + 1]!;
    const gap = text.slice(a.start + a.text.length, b.start);
    if (a.noun && b.noun && gap === ' ' && MODIFIERS.has(a.noun) && !b.joined) {
      a.noun = `${a.noun} ${b.noun}`;
      b.joined = true;
      delete b.noun;
    }
  }
  // 'parking' alone is not an entity; keep it only in compounds
  for (const t of tokens) if (t.noun === 'parking') delete t.noun;
  return tokens;
}

/** Candidate nouns, most frequent first (then alphabetical). */
export function extractNouns(texts: readonly string[]): NounCandidate[] {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const t of tokenize(text)) if (t.noun) counts.set(t.noun, (counts.get(t.noun) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([noun, count]) => ({ noun, className: pascal(noun), count }))
    .sort((a, b) => b.count - a.count || a.noun.localeCompare(b.noun));
}

/** `text` cut into plain parts and noun parts (for highlighting). */
export function highlightNouns(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const tokens = tokenize(text);
  let at = 0;
  tokens.forEach((t, i) => {
    if (!t.noun) return;
    const next = tokens[i + 1];
    const end =
      t.noun.includes(' ') && next ? next.start + next.text.length : t.start + t.text.length;
    if (t.start > at) parts.push({ text: text.slice(at, t.start) });
    parts.push({ text: text.slice(t.start, end), noun: t.noun });
    at = end;
  });
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}
