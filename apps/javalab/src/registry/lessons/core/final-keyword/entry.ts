import { defineLesson, javaFiles } from '../../../kit';

export const finalKeyword = defineLesson({
  id: 'lesson.core.final-keyword',
  title: 'final',
  track: 'core',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: '`static final int MAX_USERS = 3` is a constant: one copy, never reassigned. The compiler even inlines its value where it is used.',
    },
    {
      step: 1,
      text: '`final` on a variable means it cannot be pointed somewhere else. It says nothing about the object it points at.',
    },
    {
      step: 3,
      text: 'The "final" list now holds asha and ravi. `users = new ArrayList<>()` would not compile, but `users.add(...)` is fine.',
    },
    {
      step: 6,
      text: 'Field initialisers such as `tags = new ArrayList<>()` run at the start of the constructor, before its body.',
    },
    {
      step: 8,
      text: 'A final field must be assigned exactly once by the end of the constructor. `env` is now "prod" for good.',
    },
    {
      step: 12,
      text: '`tags` is final too, yet we just added "beta". final freezes the reference, not the object. For a list nobody can change, use `List.of(...)` or `List.copyOf(...)`.',
    },
    { step: 13, text: 'Prints 2/3 prod [beta].' },
  ],
  predict: [
    {
      id: 'quiz.final-keyword-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: ['2/3 prod [beta]', '0/3 prod []', '2/3 prod []', 'It does not compile'],
      answer: '2/3 prod [beta]',
      explanation:
        'final stops reassignment of users, env and tags, but the lists themselves are still mutable.',
    },
    {
      id: 'quiz.final-keyword-02',
      kind: 'mcq',
      prompt: 'Which statement would NOT compile in main?',
      options: [
        'users.clear();',
        'settings.tags.add("alpha");',
        'settings.env = "dev";',
        'settings = new Settings("dev");',
      ],
      answer: 'settings.env = "dev";',
      explanation:
        'env is a final field. settings is not final, so it can be reassigned; the lists can be changed through their methods.',
    },
  ],
  interviewQs: [
    'What is the difference between final, finally and finalize()?',
    'What do final classes and final methods prevent? Name a final class in the JDK and say why it is final.',
    'Does a final field make an object immutable? What else do you need for real immutability?',
  ],
});
