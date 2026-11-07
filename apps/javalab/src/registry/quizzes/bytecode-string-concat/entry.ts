import { defineQuiz, javaFiles } from '../../kit';

export const bytecodeStringConcat = defineQuiz({
  id: 'quiz.bytecode-string-concat',
  kind: 'mcq',
  topic: 'jvm',
  prompt: 'Why is the loop version slow for large n, and the StringBuilder version fast?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    's += i copies the whole string into a new String on every pass: O(n²) work',
    'StringBuilder is compiled to native code',
    'The JIT never optimises loops with Strings',
    'slow uses more threads',
  ],
  answer: 's += i copies the whole string into a new String on every pass: O(n²) work',
  explanation:
    'Strings are immutable, so each += builds a new String containing everything so far (since Java 9 via invokedynamic, but still one new String per iteration). StringBuilder appends into a growing buffer.',
  trace: 'trace.json',
});
