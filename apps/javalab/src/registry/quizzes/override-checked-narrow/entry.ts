import { defineQuiz } from '../../kit';

export const overrideCheckedNarrow = defineQuiz({
  id: 'quiz.override-checked-narrow',
  kind: 'mcq',
  lesson: 'lesson.core.checked-vs-unchecked',
  prompt:
    'An interface method is declared `void load() throws IOException`. What may an implementation declare?',
  options: [
    'Any checked exception it likes',
    'throws IOException, a subclass of it, or nothing',
    'Only throws IOException',
    'throws Exception',
  ],
  answer: 'throws IOException, a subclass of it, or nothing',
  explanation:
    'An override may not throw broader or new checked exceptions, because callers using the interface type only handle IOException. Narrower or none is fine; unchecked exceptions are always allowed.',
});
