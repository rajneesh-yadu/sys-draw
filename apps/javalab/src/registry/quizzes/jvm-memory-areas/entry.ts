import { defineQuiz, javaFiles } from '../../kit';

export const jvmMemoryAreas = defineQuiz({
  id: 'quiz.jvm-memory-areas',
  kind: 'mcq',
  topic: 'jvm',
  prompt:
    'Which JVM memory area holds the `orders` ArrayList object, and which holds the reference in the local variable?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'The object is on the stack; the reference is on the heap',
    "The object is on the heap; the reference is in main's frame on the thread's stack",
    'Both are in the metaspace',
    'Both are in the code cache',
  ],
  answer: "The object is on the heap; the reference is in main's frame on the thread's stack",
  explanation:
    'Objects live on the shared heap, locals in per-thread stack frames, class metadata in metaspace, JIT-compiled code in the code cache.',
  trace: 'trace.json',
});
