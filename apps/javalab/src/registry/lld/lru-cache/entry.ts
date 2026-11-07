import { defineLldProblem, javaFilesUnder } from '../../kit';

/**
 * Design an LRU cache (J19): composition of a hash map and a doubly linked list, O(1) get/put,
 * thread-safe. Same folder layout as the parking lot. The design is mostly one class, so the
 * entity, relationship and pattern steps are manual (compare with the references at the end).
 */
const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const lruCache = defineLldProblem({
  id: 'lld.lru-cache',
  title: 'Design an LRU cache',
  level: 2,
  tags: ['composition', 'collections', 'concurrency', 'observer'],
  requirements: {
    functional: [
      'A cache holds at most `capacity` key-value pairs.',
      'get returns the value for a key (if present); put adds or replaces a value.',
      'When a new key does not fit, the least recently used entry is evicted; both get and put count as a use.',
      'The cache reports hits, misses and evictions, and can list its keys from most to least recently used.',
    ],
    nonFunctional: [
      'get and put run in constant time, whatever the size.',
      'Many threads use one cache at the same time.',
      'Generic: any key and value types.',
    ],
    outOfScope: [
      'Distributed caching and persistence.',
      'Loading values on a miss (a read-through cache).',
      'Memory-size limits (the capacity counts entries).',
    ],
  },
  clarifyingQuestions: [
    {
      q: 'What counts as a "use" of an entry?',
      defaultAnswer: 'Both get and put; looking at size, keys or stats does not',
      options: ['Both get and put; looking at size, keys or stats does not', 'Only get'],
    },
    {
      q: 'What does putting an existing key do?',
      defaultAnswer: 'Replace the value and make it the most recent; nothing is evicted',
    },
    {
      q: 'How is the capacity measured?',
      defaultAnswer: 'In entries, at least 1',
      options: ['In entries, at least 1', 'In bytes'],
    },
    {
      q: 'Null keys or values?',
      defaultAnswer: 'Refused with NullPointerException',
      options: ['Refused with NullPointerException', 'Allowed'],
    },
    {
      q: 'What should get return for a missing key?',
      defaultAnswer: 'An empty Optional',
      options: ['An empty Optional', 'null'],
    },
    {
      q: 'How fast must get and put be?',
      defaultAnswer: 'O(1): a million operations on 100,000 entries in about a second',
    },
    {
      q: 'Is the cache shared between threads?',
      defaultAnswer: 'Yes',
      options: ['Yes', 'No'],
    },
    {
      q: 'Expiry or eviction callbacks?',
      defaultAnswer: 'Not at first (follow-ups add them)',
      options: ['Not at first (follow-ups add them)', 'Yes, from the start'],
    },
  ],
  actors: ['Calling code', 'Eviction listener'],
  useCases: [
    'Get a value by key',
    'Put a value, evicting the least recently used when full',
    'Remove a key',
    'Read hit/miss/eviction statistics',
  ],
  steps: [
    {
      id: 'clarify',
      title: 'Clarify requirements',
      instructions:
        'Pin down what counts as a use, what a put of an existing key does and how fast operations must be. The tests check the default answers, which are also written at the top of LruCache.java.',
      hints: ['The O(1) requirement decides the data structures: ask for it explicitly.'],
      check: { kind: 'clarified' },
    },
    {
      id: 'actors',
      title: 'Actors and use cases',
      instructions: 'List who uses the cache and how: at least three use cases.',
      hints: ['Calling code gets, puts and removes; monitoring reads the stats.'],
      check: { kind: 'use-cases', min: 3 },
    },
    {
      id: 'entities',
      title: 'Find the entities',
      instructions:
        'Which structures give O(1) lookup and O(1) "move to the front" and "drop the last"? Decide before coding, then tick this step. A HashMap alone has no order; a list alone has no fast lookup.',
      hints: [
        'A HashMap from key to a list node, plus a doubly linked list of nodes ordered by recency.',
        "A Node class (key, value, prev, next) is the classic answer; the JDK's LinkedHashMap in access order is the same thing ready-made.",
      ],
      check: { kind: 'manual' },
    },
    {
      id: 'relationships',
      title: 'Relationships',
      instructions:
        'LruCache owns its map and its list: both are created inside it and never handed out. Draw or write them as private final fields, then tick this step.',
      hints: [
        "Compose, don't extend: `class LruCache extends LinkedHashMap` exposes every Map method (put without eviction counting, entrySet...) to callers.",
        'Why does the node store its key? Evicting the last node must also remove it from the map.',
      ],
      check: { kind: 'manual' },
    },
    {
      id: 'behaviour',
      title: 'Behaviour and APIs',
      instructions: 'Write get, put and remove on top of your two structures.',
      hints: [
        'Sentinel head and tail nodes remove every null check from the list code.',
        'put: existing key → update and move to front; new key → if full, evict the last node first, then add to the front.',
      ],
      check: {
        kind: 'methods-exist',
        methods: [
          { type: 'LruCache', name: 'get' },
          { type: 'LruCache', name: 'put' },
          { type: 'LruCache', name: 'remove' },
        ],
      },
    },
    {
      id: 'patterns',
      title: 'Apply patterns',
      instructions:
        'This problem is about composition rather than a GoF pattern: the cache is built from two simpler parts. Check that the list logic sits in its own small class (or in a well-tested JDK one), then tick this step.',
      hints: [
        'Keeping the linked list in a RecencyList class makes LruCache read like the problem statement: look up, move to front, evict last.',
        'An eviction callback (follow-up) is an Observer: the cache keeps listeners and calls them.',
      ],
      check: { kind: 'manual' },
    },
    {
      id: 'implement',
      title: 'Implement and run',
      instructions:
        'Fill in the methods and run the visible tests. Trace one to watch the nodes move in the memory view.',
      hints: [
        'The hidden tests include a timing test: a list scan per get will not finish in time.',
      ],
      check: { kind: 'tests-pass', tests: 'visible' },
    },
    {
      id: 'concurrency',
      title: 'Concurrency',
      instructions:
        'The hidden tests run 8 threads of mixed gets, puts and removes against one cache. Make it thread-safe.',
      hints: [
        'A get changes the list order, so it is a write: a ReadWriteLock gains nothing; one lock (synchronized) around each operation is correct.',
        'Collections.synchronizedMap on the HashMap alone is not enough: the map and the list must change together.',
        'Faster under contention: split the cache into segments by key hash, each its own LRU with its own lock (approximate global LRU).',
      ],
      check: { kind: 'tests-pass', tests: 'all' },
    },
    {
      id: 'extend',
      title: 'Extend',
      instructions:
        'Start the follow-ups one at a time. An eviction listener should touch only the cache class.',
      hints: [
        'TTL: store the expiry time in the entry; check it on get, and drop expired entries before evicting a live one.',
      ],
      check: { kind: 'follow-ups', min: 1 },
    },
  ],
  starter: files('starter'),
  tests: { visible: files('visible'), hidden: files('hidden'), concurrency: files('concurrency') },
  rubric: [
    { id: 'functional', weight: 45, check: 'tests:hidden' },
    { id: 'concurrency', weight: 20, check: 'tests:concurrency' },
    { id: 'listener-in-one-file', weight: 15, check: 'followup-files:1:eviction-listener' },
    { id: 'no-error-findings', weight: 15, check: 'rules:no-errors' },
    { id: 'clarified', weight: 5, check: 'clarified' },
  ],
  followUps: [
    {
      id: 'ttl',
      title: 'Time to live',
      prompt:
        'Add `new LruCache<>(capacity, Duration ttl, Clock clock)`: an entry expires ttl after it was last put (a get does not extend it); at exactly ttl it is gone. An expired entry behaves as missing: get returns empty and counts a miss, and size() and keysMostRecentFirst() leave it out. When a new key needs room, expired entries are dropped first (not counted as evictions); only if none expired is a live entry evicted. `new LruCache<>(capacity)` keeps working without expiry.',
      tests: files('followups/ttl'),
    },
    {
      id: 'eviction-listener',
      title: 'Eviction listener',
      prompt:
        '`cache.onEviction(BiConsumer<K, V> listener)`: every listener is called, in the order added, with the key and value of each entry evicted for lack of room. Removing, updating and expiring are not evictions. Try to change only one existing file.',
      tests: files('followups/eviction-listener'),
    },
  ],
  referenceSolutions: [
    {
      name: 'HashMap + own doubly linked list',
      files: files('reference/linked-list/base'),
      notes:
        'The answer interviewers expect: a HashMap<K, Node> for lookup and a RecencyList (doubly linked, sentinel head and tail) for order; every operation is a few pointer changes. Node keeps its key so the evicted tail can be removed from the map. All public methods are synchronized: map and list change together, and a get is a write. Trade-off: one lock serialises every caller; a segmented design scales better but gives only approximate LRU.',
      followUps: [
        {
          id: 'ttl',
          files: files('reference/linked-list/followups/ttl'),
          notes:
            'Node gets an expiresAt; LruCache checks it on get, drops expired entries before evicting, and in size/keys. Without a TTL nothing is scanned, so put stays O(1). Dropping all expired entries is O(n) but only runs when the cache is full (a timer wheel or a second list ordered by expiry would avoid it).',
        },
        {
          id: 'eviction-listener',
          files: files('reference/linked-list/followups/eviction-listener'),
          notes:
            'A CopyOnWriteArrayList of BiConsumers (Observer), called from evictLeastRecent (1 file changed). Listeners run inside the lock: a slow listener slows every caller, and one that calls back into the cache from another thread could deadlock. Collecting the evicted entries and calling listeners after unlocking avoids both.',
        },
      ],
    },
    {
      name: 'LinkedHashMap in access order + lock',
      files: files('reference/linked-hash-map/base'),
      notes:
        'Composes java.util.LinkedHashMap with accessOrder=true, which is the hash map + linked list already; eviction is done by hand (not removeEldestEntry) so it can be counted. A ReentrantLock guards everything because get reorders the map. Fewer lines and well tested, but in an interview it can look like skipping the question: be ready to explain what LinkedHashMap does inside.',
      followUps: [
        {
          id: 'ttl',
          files: files('reference/linked-hash-map/followups/ttl'),
          notes:
            'Values are wrapped in a Stamped<V> record with the expiry time; LruCache unwraps, checks and drops expired entries the same way as the first solution.',
        },
        {
          id: 'eviction-listener',
          files: files('reference/linked-hash-map/followups/eviction-listener'),
          notes: 'Listeners list and one loop where the eldest entry is evicted (1 file changed).',
        },
      ],
    },
  ],
});
