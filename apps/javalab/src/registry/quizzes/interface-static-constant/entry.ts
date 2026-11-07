import { defineQuiz, javaFiles } from '../../kit';

export const interfaceStaticConstant = defineQuiz({
  id: 'quiz.interface-static-constant',
  kind: 'mcq',
  topic: 'oop',
  prompt: 'In this code, what are the modifiers of RATE and of rateFor?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'RATE is mutable; rateFor is default',
    'RATE is a private instance field; rateFor is package-private',
    'RATE is public static final; rateFor is public abstract',
    'Both are public static',
  ],
  answer: 'RATE is public static final; rateFor is public abstract',
  explanation:
    'Interface fields are implicitly public static final (constants), and methods without a body are implicitly public abstract. That is why the implementation must be public.',
  trace: 'trace.json',
});
