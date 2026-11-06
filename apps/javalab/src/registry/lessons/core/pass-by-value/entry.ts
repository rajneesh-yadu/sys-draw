import { defineLesson, javaFiles } from '../../../kit';

export const passByValue = defineLesson({
  id: 'lesson.core.pass-by-value',
  title: 'Pass-by-value (even for references)',
  track: 'core',
  level: 1,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: "`a` will be a local on main's stack frame; objects always live on the heap.",
    },
    { step: 8, text: '`a` holds a reference (an arrow) to the Point, not the Point itself.' },
    {
      step: 9,
      text: 'Calling move(a) copies the value of `a` into `p`. The value is a reference, so `p` and `a` point at the same object.',
    },
    { step: 11, text: 'Writing p.x changes the one shared object, so `a` sees x = 5.' },
    { step: 14, text: 'reassign(a) also gets a copy of the reference.' },
    {
      step: 23,
      text: 'Assigning `p` only changes the copy: `p` now points at a new Point, `a` still points at the old one.',
    },
    {
      step: 25,
      text: 'Back in main, nothing reaches Point(9, 9) any more: it is collectable (greyed out).',
    },
    { step: 26, text: 'Prints 5,2 — the mutation stuck, the reassignment did not.' },
  ],
  predict: [
    {
      id: 'quiz.pass-by-value-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: ['1,2', '5,2', '9,9', '5,9'],
      answer: '5,2',
      explanation:
        'move changes the shared object through its copy of the reference; reassign only points its own copy at a new object.',
    },
    {
      id: 'quiz.pass-by-value-02',
      kind: 'mcq',
      prompt:
        'Right after `p = new Point(9, 9)` inside reassign, how many references point at the original Point?',
      options: ['0', '1', '2'],
      answer: '1',
      explanation: 'Only `a` in main; `p` has moved to the new Point.',
    },
  ],
  interviewQs: [
    'Is Java pass-by-value or pass-by-reference? Explain with an example that reassigns a parameter.',
    'How would you write a method that "swaps" two Integer variables, and why does the naive version fail?',
    "Why can a method change the contents of a List it receives but not make the caller's variable point to a new List?",
  ],
});
