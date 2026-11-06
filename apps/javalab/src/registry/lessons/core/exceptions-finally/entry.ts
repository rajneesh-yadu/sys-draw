import { defineLesson, javaFiles } from '../../../kit';

export const exceptionsFinally = defineLesson({
  id: 'lesson.core.exceptions-finally',
  title: 'Exceptions and finally',
  track: 'core',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'A finally block runs whether the try finishes normally, returns, or throws. Watch when it runs relative to `return`.',
    },
    { step: 3, text: 'parseInt("42") succeeded: `n` is 42 and we are about to `return n`.' },
    {
      step: 4,
      text: 'The return value 42 is set aside, but before parse really returns, the finally block runs.',
    },
    {
      step: 5,
      text: 'finally printed "finally 42". Only now does the saved value go back to main.',
    },
    { step: 8, text: 'So main prints 42 after the finally line, not before.' },
    {
      step: 11,
      text: 'parseInt("x") throws NumberFormatException. The rest of the try block (`return n`) is skipped.',
    },
    {
      step: 12,
      text: 'The matching catch takes over; `e` refers to the exception object on the heap.',
    },
    { step: 14, text: 'catch is about to return -1, and again finally runs first.' },
    { step: 18, text: 'Then main prints -1.' },
  ],
  predict: [
    {
      id: 'quiz.exceptions-finally-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'finally 42\n42\nbad: x\nfinally x\n-1',
        '42\nfinally 42\nbad: x\n-1\nfinally x',
        'finally 42\n42\nbad: x\n-1',
        '42\nbad: x\nfinally x\n-1',
      ],
      answer: 'finally 42\n42\nbad: x\nfinally x\n-1',
      explanation:
        'finally runs after the return value is computed but before the method returns, so its line comes before main prints the value.',
    },
    {
      id: 'quiz.exceptions-finally-02',
      kind: 'mcq',
      prompt: 'If the finally block itself said `return 0;`, what would parse("42") return?',
      options: ['42', '0', 'It does not compile'],
      answer: '0',
      explanation:
        "A return in finally replaces the try's return value (and would even swallow an exception). Compilers warn about it; never do it.",
    },
  ],
  interviewQs: [
    'Is finally always executed? Name cases where it is not (System.exit, JVM crash, infinite loop in try, daemon thread killed).',
    'What does try-with-resources do, in what order are resources closed, and what is a suppressed exception?',
    'Why is `catch (Exception e) {}` a code smell, and what should you do instead?',
  ],
});
