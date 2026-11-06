import { defineLesson, javaFiles } from '../../../kit';

export const hashmapInternals = defineLesson({
  id: 'lesson.collections.hashmap-internals',
  title: 'HashMap internals: hashing, buckets, resize, treeify',
  track: 'collections',
  level: 3,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 1,
      text: 'A new HashMap has no table yet: capacity 0. The bucket array is allocated lazily by the first put.',
    },
    {
      step: 2,
      text: 'The first put allocated 16 buckets and set the threshold to 12 (16 × load factor 0.75). The bucket is `(hash ^ hash >>> 16) & (capacity - 1)`: "apple" went to bucket 1.',
    },
    {
      step: 4,
      text: 'Putting "apple" again found the existing key (same hash, then `equals`) and replaced the value: size is still 2.',
    },
    {
      step: 10,
      text: '"item2" landed in a bucket that was already used: a collision. The bucket now holds a chain of two nodes; lookups in it compare keys one by one.',
    },
    {
      step: 26,
      text: 'The 13th entry passed the threshold of 12, so the table doubled to 32 and every node moved to either its old index or old index + 16 (one more hash bit decides). The threshold is now 24.',
    },
    {
      step: 30,
      text: '`new HashMap<>(64)` asks for 64 buckets up front. Badge has a deliberately bad `hashCode()`: it always returns 42.',
    },
    {
      step: 43,
      text: 'The first badge sits alone in bucket 42. From now on every new badge lands in the same bucket, and HashMap must call `equals` against each node in the chain.',
    },
    {
      step: 211,
      text: 'Eight badges, one bucket: a chain of 8 nodes. A lookup here is O(n), exactly what a good hashCode avoids.',
    },
    {
      step: 245,
      text: 'The 9th collision crossed TREEIFY_THRESHOLD (8) and the table is at least 64 buckets, so the chain became a red-black tree bin: lookups in this bucket are O(log n) now. With a smaller table HashMap would have resized instead.',
    },
    {
      step: 248,
      text: 'A brand-new `Badge(8)` finds "dev8" because it is equal to the stored key and has the same hash. Equal objects must have equal hash codes.',
    },
  ],
  predict: [
    {
      id: 'quiz.hashmap-internals-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: ['14 4\n9 dev8', '15 3\n9 dev8', '14 3\n9 null', '15 4\n1 dev8'],
      answer: '14 4\n9 dev8',
      explanation:
        'Re-putting "apple" replaces its value (so 2 + 12 = 14 keys and apple → 4). The badges all collide but are not equal, so all 9 are kept, and an equal new Badge(8) finds dev8.',
    },
    {
      id: 'quiz.hashmap-internals-02',
      kind: 'mcq',
      prompt:
        'If `owners` were created with `new HashMap<>()` (16 buckets), what would the 9th colliding put do?',
      options: [
        'Treeify the bucket',
        'Resize the table to 32 instead of treeifying',
        'Throw an exception',
        'Replace the oldest entry',
      ],
      answer: 'Resize the table to 32 instead of treeifying',
      explanation:
        'Treeifying needs a table of at least MIN_TREEIFY_CAPACITY (64); a smaller table resizes instead, hoping the collisions spread out.',
    },
  ],
  interviewQs: [
    'Walk through `map.put(k, v)`: hashing, bucket index, collision handling, resize and treeify.',
    'Why is the HashMap capacity always a power of two, and why does `hash()` XOR the high bits into the low bits?',
    'What happens if you mutate a key object after putting it in a HashMap?',
  ],
});
