import { defineQuiz, javaFiles } from '../../kit';

export const gcReachability = defineQuiz({
  id: 'quiz.gc-reachability',
  kind: 'mcq',
  topic: 'jvm',
  prompt:
    'After the line marked // here, how many of the three Node objects can the garbage collector reclaim?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'One: c',
    'Two: b and c',
    'Three: the cycle cannot be traced',
    'None: all three are reachable from a',
  ],
  answer: 'None: all three are reachable from a',
  explanation:
    'Reachability, not reference counting: a is a live local (a GC root) and the cycle a → b → c → a keeps all three reachable. Set a to null too and the whole cycle becomes garbage at once.',
  trace: 'trace.json',
});
